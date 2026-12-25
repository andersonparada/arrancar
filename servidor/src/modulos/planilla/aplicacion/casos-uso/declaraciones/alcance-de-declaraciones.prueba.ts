import { describe, expect, it } from 'vitest';
import { FiltroDeAuditoriaSensible } from '../../../../core/bitacora/aplicacion/filtro-de-auditoria-sensible.js';
import { RECURSOS_SENSIBLES_DE_PLANILLA } from '../../../recursos-sensibles.js';
import type { DeclaracionDto } from '../../dto/declaracion.dto.js';
import { auditoriaDeDeclaracionesVisible } from './alcance-de-declaraciones.js';
import { AnularDeclaracion } from './anular-declaracion.js';
import { AnularPagoDeIsr } from './anular-pago-de-isr.js';
import {
  ConsultarAvisosDeDeclaraciones,
  ListarDeclaraciones,
  ObtenerDeclaracion,
} from './consultas-de-declaraciones.js';
import { ConsultarIsrDelMes, ListarPagosDeIsr } from './consultas-de-isr.js';
import { entornoDeDeclaraciones, operador, vista, type OpcionesDelEntorno } from './dobles-de-declaraciones.soporte.js';
import { PagarIsrRetenido } from './isr-retenido.js';
import { MarcarPresentada } from './marcar-presentada.js';
import { PagarDeclaracion } from './pagar-declaracion.js';
import { PrepararDeclaracion } from './preparar-declaracion.js';

const MES = '2026-03-01';
const cuenta = { cuentaBancariaId: 'cuenta-1' };

/** Prepara y paga el ISR viendo todo; el `entorno` devuelto es el de quien ve solo una parte, sobre los mismos datos. */
async function conDatos(opciones: OpcionesDelEntorno = {}) {
  const alcance = { entera: true };
  const entorno = entornoDeDeclaraciones({ resumen: { afiliadosSinNumero: 3 }, ...opciones });
  entorno.dependencias.consultas.veLaEmpresaEntera = async () => alcance.entera;
  const ficha = (await new PrepararDeclaracion(entorno.dependencias).ejecutar(operador, {
    mes: MES,
    vista,
  })) as DeclaracionDto;
  const solicitud = { mes: MES, ...cuenta };
  const pago = await new PagarIsrRetenido(entorno.dependencias).ejecutar(operador, { solicitud, vista });
  alcance.entera = false;
  return { ...entorno, ficha, pago };
}

type Datos = Awaited<ReturnType<typeof conDatos>>;

const acciones = ({ dependencias, ficha, pago }: Datos): Array<() => Promise<unknown>> => {
  const id = { declaracionId: ficha.id, vista };
  const motivo = { motivo: 'Se declaró con una cifra mal' };
  return [
    () => new PrepararDeclaracion(dependencias).ejecutar(operador, { mes: '2026-02-01', vista }),
    () => new PrepararDeclaracion(dependencias).ejecutar(operador, { mes: '2026-04-01', vista }),
    () =>
      new MarcarPresentada(dependencias).ejecutar(operador, {
        ...id,
        solicitud: { numeroDePlanillaIgss: 'PL-1', totalDeLaBoleta: '1400.00' },
      }),
    () => new PagarDeclaracion(dependencias).ejecutar(operador, { ...id, solicitud: cuenta }),
    () => new AnularDeclaracion(dependencias).ejecutar(operador, { ...id, solicitud: motivo }),
    () => new PagarIsrRetenido(dependencias).ejecutar(operador, { solicitud: { mes: MES, ...cuenta }, vista }),
    () => new AnularPagoDeIsr(dependencias).ejecutar(operador, { pagoId: pago.id, solicitud: motivo, vista }),
  ];
};

const SIN_CIFRAS = {
  cifrasOcultas: true,
  trabajadores: null,
  base: null,
  laboral: null,
  patronal: null,
  irtra: null,
  intecap: null,
  total: null,
  altas: null,
  bajas: null,
};
const CON_NOTA = expect.objectContaining({ codigo: 'declaraciones_con_alcance_parcial' });

describe('declaraciones con alcance parcial (ocultar)', () => {
  it('la lista y la ficha salen sin dinero ni conteos, con los avisos sin números y la nota', async () => {
    const { dependencias, ficha } = await conDatos();

    const [deLaLista] = await new ListarDeclaraciones(dependencias).ejecutar(operador, { vista });
    const una = await new ObtenerDeclaracion(dependencias).ejecutar(operador, { declaracionId: ficha.id, vista });

    for (const vistaParcial of [deLaLista!, una]) {
      expect(vistaParcial).toMatchObject({ ...SIN_CIFRAS, mes: MES, estado: 'preparada' });
      expect(vistaParcial.avisos).toEqual([{ codigo: 'afiliacion_sin_numero', detalle: '' }, CON_NOTA]);
    }
  });

  it('el ISR del mes, sus pagos y los avisos generales tampoco llevan cifras', async () => {
    const { dependencias } = await conDatos();

    const isr = await new ConsultarIsrDelMes(dependencias).ejecutar(operador, { mes: MES, vista });
    const [pago] = await new ListarPagosDeIsr(dependencias).ejecutar(operador, { vista });
    const avisos = await new ConsultarAvisosDeDeclaraciones(dependencias).ejecutar(operador);

    expect(isr).toMatchObject({ cifrasOcultas: true, retenido: null, pago: { monto: null, estado: 'vigente' } });
    expect(isr.avisos).toEqual([CON_NOTA]);
    expect(pago).toMatchObject({ monto: null, movimientoId: null, cifrasOcultas: true });
    expect(avisos).toContainEqual(CON_NOTA);
  });

  it('ninguna acción se deja hacer y nada llega a Bancos', async () => {
    const datos = await conDatos();
    const antes = [...datos.anotaciones.bancos];

    for (const accion of acciones(datos)) {
      await expect(accion()).rejects.toMatchObject({ codigo: 'declaracion_fuera_de_alcance' });
    }
    expect(datos.anotaciones.bancos).toEqual(antes);
  });

  it('revisa el alcance antes de devolver un resultado guardado con la clave de idempotencia', async () => {
    const datos = await conDatos();
    datos.dependencias.operaciones.buscar = async () => ({ monto: '400.00' });
    const solicitud = { mes: MES, claveDeIdempotencia: 'clave-1', ...cuenta };

    await expect(
      new PagarIsrRetenido(datos.dependencias).ejecutar(operador, { solicitud, vista }),
    ).rejects.toMatchObject({ codigo: 'declaracion_fuera_de_alcance' });
  });

  it('con `permitir` ve las cifras según sus permisos', async () => {
    const { dependencias, ficha } = await conDatos({ conAlcanceParcial: 'permitir' });

    const una = await new ObtenerDeclaracion(dependencias).ejecutar(operador, { declaracionId: ficha.id, vista });

    expect(una).toMatchObject({ cifrasOcultas: false, trabajadores: 2, total: '1400.00' });
  });
});

describe('auditoría de las declaraciones', () => {
  const filtro = new FiltroDeAuditoriaSensible({
    permisoDe: (recurso) => RECURSOS_SENSIBLES_DE_PLANILLA.find((r) => r.recurso === recurso)?.permisoParaVer,
    ocultaExistencia: () => false,
    exigeVerTodo: (recurso) => !!RECURSOS_SENSIBLES_DE_PLANILLA.find((r) => r.recurso === recurso)?.exigeVerTodo,
  });
  const entradas = ['planilla.declaraciones', 'planilla.isr-retenido'].map((recurso) => ({
    recurso,
    anterior: { total: '1400.00' },
  }));
  const contenido = async (opciones: OpcionesDelEntorno) => {
    const { dependencias } = entornoDeDeclaraciones(opciones);
    const enteros = await auditoriaDeDeclaracionesVisible(dependencias, operador);
    return filtro.filtrar(entradas, new Set(['planilla.montos.ver']), enteros).map(({ anterior }) => anterior);
  };

  it('quien ve una parte no lee las cifras; quien ve todo, o con `permitir`, sí', async () => {
    const cifras = { total: '1400.00' };

    expect(await contenido({ veLaEmpresaEntera: false })).toEqual([null, null]);
    expect(await contenido({ veLaEmpresaEntera: true })).toEqual([cifras, cifras]);
    expect(await contenido({ veLaEmpresaEntera: false, conAlcanceParcial: 'permitir' })).toEqual([cifras, cifras]);
  });
});
