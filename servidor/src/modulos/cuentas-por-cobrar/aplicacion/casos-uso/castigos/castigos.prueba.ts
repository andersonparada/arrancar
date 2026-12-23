import { beforeEach, describe, expect, it } from 'vitest';
import { CastigosEnMemoria } from '../../../pruebas/dobles-de-castigos.js';
import { EscenarioDeSaldos, HOY_DE_SALDOS } from '../../../pruebas/escenario-de-saldos.js';
import type { FilaDeDocumento } from '../../puertos/puertos-de-consultas.js';
import { AnularCastigo } from './anular-castigo.js';
import { AnularRecuperacion } from './anular-recuperacion.js';
import { ListarCastigos, ProponerCastigo } from './leer-castigos.js';
import { RegistrarCastigo } from './registrar-castigo.js';
import { RegistrarRecuperacion } from './registrar-recuperacion.js';

let e: EscenarioDeSaldos;
let castigos: CastigosEnMemoria;
let regimen: string;

beforeEach(() => {
  e = new EscenarioDeSaldos();
  castigos = new CastigosEnMemoria();
  regimen = 'utilidades';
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
    empresa: { regimenIsr: async () => regimen, estaInscrita: async () => true },
    archivos: {} as never,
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
    expect(castigo.avisos.join(' ')).toMatch(/IVA de esta factura no se recupera.*deducible.*archivo del respaldo/);
    expect(e.publicador.nombres()).toEqual(['cuentas-por-cobrar.castigo_registrado']);
    expect(e.libro.ordenes).toEqual([{ documentoId: factura.documentoId, procesado: true }]);
    await expect(castigar(factura.id, '12.01')).rejects.toMatchObject({ codigo: 'castigo_excede_el_saldo' });
  });

  it('propone el saldo y el aviso, y dice que no hay efecto fiscal fuera de utilidades', async () => {
    regimen = 'opcional_simplificado';
    const factura = e.factura();
    const propuesta = await new ProponerCastigo(dependencias()).ejecutar(e.operador, factura.id);
    expect(propuesta).toMatchObject({ saldo: '112.00', fechaMinima: '2026-03-10' });
    expect(propuesta.avisos).toContain('No tiene efecto fiscal en su régimen.');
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
