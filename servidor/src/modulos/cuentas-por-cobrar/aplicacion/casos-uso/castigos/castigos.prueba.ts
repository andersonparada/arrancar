import { beforeEach, describe, expect, it } from 'vitest';
import { FuncionesEnMemoria, guardiaDePrueba, TODO_ENCENDIDO } from '../../funciones/dobles-de-funciones.soporte.js';
import { CastigosEnMemoria } from '../../../pruebas/dobles-de-castigos.js';
import { EscenarioDeSaldos, HOY_DE_SALDOS } from '../../../pruebas/escenario-de-saldos.js';
import type { FilaDeDocumento } from '../../puertos/puertos-de-consultas.js';
import { AnularCastigo } from './anular-castigo.js';
import { AnularRecuperacion } from './anular-recuperacion.js';
import { ListarCastigos } from './leer-castigos.js';
import { ProponerCastigo } from './proponer-castigo.js';
import { AdjuntarArchivoDeCastigo } from './archivo-del-castigo.js';
import { RegistrarCastigo } from './registrar-castigo.js';
import { RegistrarRecuperacion } from './registrar-recuperacion.js';

let e: EscenarioDeSaldos;
let castigos: CastigosEnMemoria;
let regimen: string;
/** Desde qué día cabe el monto, como lo diría la base (la regla se prueba con PostgreSQL en las pruebas de la API). */
let reabierto: string | null;
let revisados: number;

beforeEach(() => {
  e = new EscenarioDeSaldos();
  castigos = new CastigosEnMemoria();
  regimen = 'utilidades';
  reabierto = null;
  revisados = 0;
});

function dependencias() {
  const consultas = Object.assign(Object.create(e.consultas) as typeof e.consultas, {
    buscar: async (id: string): Promise<FilaDeDocumento | null> => {
      const fila = await e.consultas.buscar(id);
      return fila && { ...fila, saldoCentavos: fila.saldoCentavos - castigos.rebajado(id) };
    },
  });
  return {
    ...e.comunes(),
    consultas,
    castigos,
    lecturas: castigos,
    numerador: { siguiente: async () => ({ numero: 1, anio: 2026 }) },
    empresa: {
      regimenIsr: async () => regimen,
      estaInscrita: async () => true,
      libroDeComprasActivo: async () => true,
    },
    cabida: { enElCargo: async () => reabierto, enElCastigo: async () => null },
    rastros: { de: async () => null },
    archivos: {
      revisar: async () => {
        revisados += 1;
        throw new Error('no debía revisarse');
      },
    } as never,
  };
}

const castigar = (cargoId: string, monto = '112.00', fecha?: string) =>
  new RegistrarCastigo(dependencias()).ejecutar(e.operador, {
    cargoId,
    monto,
    fecha,
    causa: 'insolvencia',
    motivo: 'Cerró el negocio',
    respaldo: 'Cartas de cobro de enero',
  });
const recuperar = (castigoId: string, monto: string, fecha?: string) =>
  new RegistrarRecuperacion(dependencias()).ejecutar(e.operador, { castigoId, monto, fecha, motivo: 'Pagó' });
const anular = (id: string) => new AnularCastigo(dependencias()).ejecutar(e.operador, { id, motivo: 'Error' });
const anularRecuperacion = (id: string) =>
  new AnularRecuperacion(dependencias()).ejecutar(e.operador, { id, motivo: 'Error' });

describe('castigar', () => {
  it('baja el saldo, copia el régimen y avisa sin impedir nada', async () => {
    const factura = e.factura();
    const castigo = await castigar(factura.id, '100.00');
    expect(castigo).toMatchObject({ numero: '1/2026', monto: '100.00', regimenIsr: 'utilidades', recuperado: '0.00' });
    expect(castigo.avisos.join(' ')).toMatch(/no cambia el Libro de ventas.*deducible del ISR.*archivo del respaldo/);
    expect(e.publicador.nombres()).toEqual(['cuentas-por-cobrar.castigo_registrado']);
    expect(e.libro.ordenes).toEqual([{ documentoId: factura.documentoId, procesado: true }]);
    await expect(castigar(factura.id, '12.01')).rejects.toMatchObject({ codigo: 'castigo_excede_el_saldo' });
  });

  it('propone el saldo y el aviso, y dice que no hay efecto fiscal fuera de utilidades', async () => {
    regimen = 'opcional_simplificado';
    const factura = e.factura();
    const propuesta = await new ProponerCastigo(dependencias()).ejecutar(e.operador, { cargoId: factura.id });
    expect(propuesta).toMatchObject({ saldo: '112.00', fechaMinima: '2026-03-10' });
    expect(propuesta.avisoDeIsr).toBe('No tiene efecto en el ISR en su régimen.');
    expect(propuesta.motivoDeFechaMinima).toBe('No antes del 10/03/2026: es la fecha del documento.');
  });

  it('el aviso de ISR es el de la fecha pedida, igual que al registrar, y la fecha mínima no cambia', async () => {
    const vigencias = (fecha: string) => (fecha < '2026-03-15' ? 'utilidades' : 'opcional_simplificado');
    const conVigencias = () => ({
      ...dependencias(),
      empresa: { ...dependencias().empresa, regimenIsr: async (_: string, fecha: string) => vigencias(fecha) },
    });
    const factura = e.factura();
    const proponer = (fecha?: string) =>
      new ProponerCastigo(conVigencias()).ejecutar(e.operador, { cargoId: factura.id, fecha });

    const antes = await proponer('2026-03-12');
    const hoy = await proponer();
    const castigo = await new RegistrarCastigo(conVigencias()).ejecutar(e.operador, {
      ...{ cargoId: factura.id, monto: '1.00', fecha: '2026-03-12' },
      ...{ causa: 'insolvencia', motivo: 'Cerró', respaldo: 'Cartas' },
    });

    expect(antes.avisoDeIsr).toMatch(/deducible/);
    expect(castigo.avisos).toContain(antes.avisoDeIsr);
    expect(hoy.avisoDeIsr).toMatch(/No tiene efecto/);
    expect(antes.fechaMinima).toBe(hoy.fechaMinima);
    await expect(proponer('2026-03-21')).rejects.toMatchObject({ codigo: 'fecha_de_aplicacion_invalida' });
  });

  it('no admite fechas antes de la emisión, futuras ni antes del inicio en un saldo inicial', async () => {
    const factura = e.factura();
    await expect(castigar(factura.id, '1.00', '2026-03-09')).rejects.toMatchObject({
      codigo: 'fecha_de_aplicacion_invalida',
    });
    await expect(castigar(factura.id, '1.00', '2026-03-21')).rejects.toMatchObject({
      codigo: 'fecha_de_aplicacion_invalida',
    });
    e.cargaInicial.fechaDeInicio = '2026-03-15';
    const inicial = e.documentos.sembrar({ clienteId: e.cliente, origen: 'saldo_inicial', documentoId: null });
    await expect(castigar(inicial.id, '1.00', '2026-03-12')).rejects.toMatchObject({
      codigo: 'fecha_anterior_al_inicio',
    });
  });
});

describe('la fecha mínima', () => {
  const proponer = (cargoId: string) => new ProponerCastigo(dependencias()).ejecutar(e.operador, { cargoId });

  it.each([
    ['el día de entrada', /entró a la cartera el 15\/03\/2026/, 'fecha_de_aplicacion_invalida'],
    ['la reapertura del saldo', /se reabrió el 18\/03\/2026/, 'fecha_de_aplicacion_invalida'],
    ['la fecha de inicio', /saldo inicial: no antes de la fecha de inicio, 15\/03\/2026/, 'fecha_anterior_al_inicio'],
  ])('la propuesta y el registro dan la misma fecha y motivo: %s', async (limite, motivo, codigo) => {
    const inicial = limite === 'la fecha de inicio';
    const cargo = e.documentos.sembrar({
      clienteId: e.cliente,
      ...(inicial ? { origen: 'saldo_inicial' as const, documentoId: null } : {}),
      ...(limite === 'el día de entrada' ? { origen: 'sin_auxiliar' as const, ingresadoEl: '2026-03-15' } : {}),
    });
    if (inicial) e.cargaInicial.fechaDeInicio = '2026-03-15';
    if (limite === 'la reapertura del saldo') reabierto = '2026-03-18';

    const propuesta = await proponer(cargo.id);

    expect(propuesta.motivoDeFechaMinima).toMatch(motivo);
    const rechazo = castigar(cargo.id, '1.00', '2026-03-12');
    await expect(rechazo).rejects.toMatchObject({ codigo, message: propuesta.motivoDeFechaMinima });
    await expect(castigar(cargo.id, '1.00', propuesta.fechaMinima)).resolves.toMatchObject({ monto: '1.00' });
  });
});

describe('el archivo no se revisa si se va a rechazar', () => {
  const adjuntar = (castigoId: string) =>
    new AdjuntarArchivoDeCastigo(dependencias()).ejecutar(e.operador, {
      castigoId,
      contenido: Buffer.from('x'),
      nombre: null,
    });

  it('con un castigo anulado, inexistente o la cartera apagada no se llama a revisar', async () => {
    const { id } = await castigar(e.factura().id, '100.00');
    await anular(id);
    await expect(adjuntar(id)).rejects.toMatchObject({ codigo: 'castigo_no_vigente' });
    await expect(adjuntar(crypto.randomUUID())).rejects.toMatchObject({ codigo: 'no_encontrado' });
    const apagada = guardiaDePrueba(undefined, new FuncionesEnMemoria({ ...TODO_ENCENDIDO, cartera: false }));
    const sinCartera = new AdjuntarArchivoDeCastigo({ ...dependencias(), guardia: apagada });
    await expect(
      sinCartera.ejecutar(e.operador, { castigoId: id, contenido: Buffer.from('x'), nombre: null }),
    ).rejects.toMatchObject({ codigo: 'cartera_no_disponible' });
    expect(revisados).toBe(0);
  });
});

describe('recuperar y anular', () => {
  it('reabre el saldo hasta lo castigado y avisa que es renta gravada', async () => {
    const { id } = await castigar(e.factura().id, '100.00');
    const recuperado = await recuperar(id, '60.00');
    expect(recuperado).toMatchObject({ recuperado: '60.00', recuperaciones: [{ monto: '60.00' }] });
    expect(recuperado.avisos.join(' ')).toMatch(/renta gravada/);
    await expect(recuperar(id, '40.01')).rejects.toMatchObject({ codigo: 'recuperacion_excede_el_castigo' });
    const lista = await new ListarCastigos(dependencias()).ejecutar(e.operador, {
      filtro: {},
      paginacion: { pagina: 1, limite: 10 },
    });
    expect(lista.filas[0]!.recuperado).toBe('60.00');
  });

  it('para anular el castigo primero se anulan sus recuperaciones, y queda rastro', async () => {
    const { id } = await castigar(e.factura().id, '100.00');
    const { recuperaciones } = await recuperar(id, '60.00');
    await expect(anular(id)).rejects.toMatchObject({ codigo: 'castigo_con_recuperaciones' });
    await anularRecuperacion(recuperaciones[0]!.id);
    await expect(anularRecuperacion(recuperaciones[0]!.id)).rejects.toMatchObject({
      codigo: 'recuperacion_no_vigente',
    });
    await expect(anular(id)).resolves.toMatchObject({ estado: 'anulado', avisos: [] });
    await expect(recuperar(id, '1.00')).rejects.toMatchObject({ codigo: 'castigo_no_vigente' });
    expect(e.auditoria.acciones()).toEqual([
      'cuentas-por-cobrar.castigos:anular',
      'cuentas-por-cobrar.castigos:anular',
    ]);
    expect(e.publicador.nombres()).toContain('cuentas-por-cobrar.castigo_anulado');
  });

  it('no anula una recuperación que ya se cobró', async () => {
    const factura = e.factura();
    const { id } = await castigar(factura.id, '100.00');
    const { recuperaciones } = await recuperar(id, '60.00', HOY_DE_SALDOS);
    // El cargo debe Q72.00; con Q20.00 quedaría menos de lo recuperado.
    e.consultas.saldos.set(factura.id, 3000);
    await expect(anularRecuperacion(recuperaciones[0]!.id)).rejects.toMatchObject({
      codigo: 'recuperacion_ya_cobrada',
    });
  });
});
