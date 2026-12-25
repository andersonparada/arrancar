/**
 * CU-9d (c): la revisión del cierre de la carga avisa de las compras anteriores cargadas aparte del saldo y de los cortes
 * distintos, y pide motivo si quedan costos anteriores al inicio (`diseno-cultivos.md`, casos 27 a 33).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { propietarioDe, RUTA_DE_ASIGNACIONES } from './soporte/escenario-de-asignaciones.js';
import {
  crearRubro,
  mediador,
  preguntarACultivos,
  rutaDeSaldo,
} from './soporte/escenario-de-carga-inicial-de-cultivos.js';
import {
  aplicarInsumos,
  armarEscenarioDeCostos,
  asignarCompra,
  asignarCompraAnterior,
  cicloNuevo,
  INICIO_CON_COSTOS as INICIO,
  type EscenarioDeCostos,
} from './soporte/escenario-de-costos-con-saldo.js';
import { anular } from './soporte/escenario-de-fecha-de-inicio-de-cultivos.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

/** Lo que se da de una compra anterior: ni proveedor, ni número de factura, ni enlace al documento (CU-P20). */
const CAMPOS_DE_COMPRA_ANTERIOR = [
  ...['anio', 'asignacionId', 'destino', 'fecha', 'fechaDelOrigen'],
  ...['monto', 'numero', 'rubroId', 'rubroNombre'],
];
const entorno = usarEntornoApi();
let s: EscenarioDeCostos;
let conSaldo = '';

const propietario = () => propietarioDe(s.e);
const ruta = (accion: string) => `/api/empresas/${s.e.siembras.cuenta.empresaId}/carga-inicial/${accion}`;
const revisar = (usuario?: Parameters<typeof preguntarACultivos>[2]) =>
  preguntarACultivos(
    s.e.siembras,
    (operador) =>
      mediador.preguntarATodos(operador, 'empresas.revisar_cierre_de_carga', {
        empresaId: operador.empresaId,
        fechaDeInicio: INICIO,
      }),
    usuario,
  );
const codigos = (revision: Awaited<ReturnType<typeof revisar>>) => revision!.hallazgos.map(({ codigo }) => codigo);

beforeAll(async () => {
  s = await armarEscenarioDeCostos(entorno, 'revisiondesaldos');
  const rubroId = await crearRubro(s.e.siembras);
  conSaldo = await cicloNuevo(s);
  await asignarCompraAnterior(s, conSaldo);
  await asignarCompraAnterior(s, conSaldo, '150');
  await asignarCompraAnterior(s, null, '300');
  await anular(s, `${RUTA_DE_ASIGNACIONES}/${await asignarCompraAnterior(s, conSaldo)}`);
  await asignarCompra(s, conSaldo, '75');
  const cargado = await propietario().post(rutaDeSaldo(conSaldo), {
    fechaDeCorte: '2026-06-15',
    renglones: [{ rubroId, monto: '1000.00' }],
  });
  expect(cargado.estado, JSON.stringify(cargado.cuerpo)).toBe(200);
});

describe('la revisión del cierre de la carga con saldos', () => {
  it('lista las compras aparte y el corte distinto, sin montos', async () => {
    const revision = await revisar();

    expect(codigos(revision)).toEqual(
      expect.arrayContaining([
        'compras_anteriores_en_ciclo_con_saldo',
        'compras_anteriores_en_bolsa_comun',
        'corte_distinto_del_dia_anterior',
      ]),
    );
    const compras = revision!.hallazgos.find((h) => h.codigo === 'compras_anteriores_en_ciclo_con_saldo')!;
    expect(compras).toMatchObject({ nivel: 'aviso', registro: { id: conSaldo } });
    expect(compras.mensaje).toContain('Tiene 2 compras de antes del 01/07/2026');
    expect(JSON.stringify(revision!.hallazgos.map((h) => h.mensaje))).not.toContain('Q ');
    expect(revision!.resumen).toBe('1 ciclo con saldo inicial. El corte esperado es el 30/06/2026.');
  });

  it('quien ve otra localidad cuenta lo que no ve', async () => {
    const otra = await crearLocalidadDePrueba(propietario(), 'REV-2');
    const usuario = await crearUsuarioConPermisos(entorno, s.e.siembras.cuenta, {
      ...{ nombres: 'Otra', apellidos: 'Revision', permisos: ['cultivos.ciclos.ver'] },
    });
    const usuarioId = (await usuario.get('/api/sesion')).cuerpo.usuario.id as string;
    await propietario().put(`/api/empresas/localidades/accesos/${usuarioId}`, { localidadIds: [otra] });

    const revision = await revisar(usuario);

    expect(codigos(revision)).toContain('compras_anteriores_en_ciclo_con_saldo_sin_nombrar');
    expect(codigos(revision)).not.toContain('compras_anteriores_en_ciclo_con_saldo');
  });

  it('con solo avisos la carga cierra sin motivo, y cerrada la lectura da solo cuántas compras y cuánto suman', async () => {
    const usuario = await crearUsuarioConPermisos(entorno, s.e.siembras.cuenta, {
      ...{ nombres: 'Saldos', apellidos: 'Costos' },
      permisos: ['cultivos.ciclos.cargar-saldo-inicial', 'cultivos.costos.ver'],
    });
    const usuarioId = (await usuario.get('/api/sesion')).cuerpo.usuario.id as string;
    const acceso = { localidadIds: [s.e.siembras.localidadId] };
    await propietario().put(`/api/empresas/localidades/accesos/${usuarioId}`, acceso);
    const lecturaAbierta = await usuario.get(rutaDeSaldo(conSaldo));
    const avisos = await revisar();

    const cerrada = await propietario().post(ruta('cerrar'), {});
    const lecturaCerrada = await usuario.get(rutaDeSaldo(conSaldo));
    const reabierta = await propietario().post(ruta('reabrir'), { motivo: 'Sigue la prueba' });

    expect(avisos!.hallazgos.map(({ nivel }) => nivel)).toEqual(['aviso', 'aviso', 'aviso']);
    expect(cerrada.estado, JSON.stringify(cerrada.cuerpo)).toBe(200);
    expect(reabierta.estado, JSON.stringify(reabierta.cuerpo)).toBe(200);
    const resumenDeCompras = { ciclo: { cantidad: 2, total: '950.00' }, bolsa: { cantidad: 1, total: '300.00' } };
    for (const lectura of [lecturaAbierta, lecturaCerrada]) {
      expect(lectura.estado, JSON.stringify(lectura.cuerpo)).toBe(200);
      expect(lectura.cuerpo.resumenDeCompras).toEqual(resumenDeCompras);
    }
    expect(lecturaAbierta.cuerpo.comprasAnteriores.map((c: { destino: string }) => c.destino)).toEqual([
      'ciclo',
      'ciclo',
      'bolsa',
    ]);
    expect(Object.keys(lecturaAbierta.cuerpo.comprasAnteriores[0]).sort()).toEqual(CAMPOS_DE_COMPRA_ANTERIOR);
    expect(lecturaCerrada.cuerpo.comprasAnteriores).toEqual([]);
    expect(lecturaCerrada.cuerpo.impedimento).not.toBeNull();
  });

  it('con un costo anterior al inicio pide motivo para cerrar, y con él cierra', async () => {
    const cicloId = await cicloNuevo(s);
    const aplicacionId = await aplicarInsumos(s, cicloId);
    await comoPropietario(`update cultivos.aplicaciones set fecha = '2026-06-28' where id = $1`, [aplicacionId]);

    const revision = await revisar();
    const sinMotivo = await propietario().post(ruta('cerrar'), {});
    const conMotivo = await propietario().post(ruta('cerrar'), { motivo: 'Ya lo revisó el contador' });

    expect(revision!.hallazgos[0]).toMatchObject({ codigo: 'costos_anteriores_al_inicio', nivel: 'pide_motivo' });
    expect(sinMotivo.cuerpo.error.codigo).toBe('motivo_de_cierre_requerido');
    expect(conMotivo.estado, JSON.stringify(conMotivo.cuerpo)).toBe(200);
  });
});
