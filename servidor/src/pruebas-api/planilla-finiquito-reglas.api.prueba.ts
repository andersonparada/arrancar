import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_NOVEDADES,
  RUTA_DE_PLANILLAS,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { emisionesDeLaConstancia, rastroDeLaConstancia } from './planilla-constancias.soporte.js';
import { altaDeTrabajador, nuevaPersona } from './planilla-trabajadores.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let sinMontos: ClienteApi;
let indefinidoId: string;
let ordinariaId: string;

const RUTA_DE_TRABAJADORES = '/api/planilla/trabajadores';
const FIN = '2026-03-06';
const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };
const FUENTE = 'Acuerdo de prueba finiquito reglas';

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Finiquito reglas',
    usuario: 'propietariofiniquitoreglas',
    modulos: ['terceros', 'planilla'],
  });
  escenario = await prepararPlanilla(cuenta);
  const permisos = ['planilla.planillas.ver', 'planilla.grupos-de-pago.ver-todos', 'empresas.localidades.ver-todas'];
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De reglas',
    permisos: [...permisos, 'planilla.planillas.aprobar', 'planilla.planillas.anular', 'planilla.montos.ver'],
  });
  sinMontos = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Sin',
    apellidos: 'Montos',
    permisos,
  });
  const persona = await nuevaPersona(cuenta);
  const indefinido = altaDeTrabajador(
    { ...escenario, terceroId: persona },
    { relacion: { tipoDeContrato: 'indefinido', fechaDeFinEstimada: null } },
  );
  const alta = await cuenta.propietario.post(RUTA_DE_TRABAJADORES, indefinido);
  if (alta.estado !== 201) throw new Error(`Indefinido: ${alta.estado} ${JSON.stringify(alta.cuerpo)}`);
  indefinidoId = alta.cuerpo.trabajador.id;
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = '${FUENTE}'`, []);
});

const terminar = (cuerpo: Record<string, unknown>, id = escenario.trabajadorId) =>
  cuenta.propietario.post(`${RUTA_DE_TRABAJADORES}/${id}/terminar`, { fechaDeFin: FIN, ...cuerpo });

const enLote = (cuerpo: Record<string, unknown>, ids = [escenario.trabajadorId]) =>
  cuenta.propietario.post(`${RUTA_DE_TRABAJADORES}/terminar-en-lote`, {
    trabajadorIds: ids,
    fechaDeFin: FIN,
    ...cuerpo,
  });

describe('terminar una relación: las reglas valen en la terminación individual y en el lote', () => {
  it('sin confirmar la inamovilidad responde su error propio, no un 400 genérico', async () => {
    const individual = await terminar({ causaDeFin: 'renuncia' });
    expect(individual.estado).toBe(400);
    expect(individual.cuerpo.error.codigo).toBe('confirmacion_de_inamovilidad_requerida');
    const lote = await enLote({});
    expect(lote.cuerpo.error.codigo).toBe('confirmacion_de_inamovilidad_requerida');
  });

  it('un contrato indefinido no termina por fin de plazo u obra, ni solo ni en lote', async () => {
    const individual = await terminar(
      { causaDeFin: 'fin_de_plazo_u_obra', confirmoSinInamovilidad: true, confirmoRenunciaEscritaYVoluntaria: true },
      indefinidoId,
    );
    expect(individual.estado).toBe(422);
    expect(individual.cuerpo.error.codigo).toBe('causa_no_corresponde_al_contrato');
    const lote = await enLote({ confirmoSinInamovilidad: true, confirmoRenunciaEscritaYVoluntaria: true }, [
      indefinidoId,
    ]);
    expect(lote.estado).toBe(422);
    expect(lote.cuerpo.error.codigo).toBe('causa_no_corresponde_al_contrato');
  });

  it('el lote no termina a quien tiene novedades después de la fecha de fin', async () => {
    const posterior = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/campo`, {
      novedades: [novedadDeDias(escenario, '2026-03-20')],
    });
    expect(posterior.estado, JSON.stringify(posterior.cuerpo)).toBe(201);
    const lote = await enLote({ confirmoSinInamovilidad: true, confirmoRenunciaEscritaYVoluntaria: true });
    expect(lote.estado).toBe(422);
    expect(lote.cuerpo.error.codigo).toBe('novedades_despues_del_fin');
    const [novedad] = posterior.cuerpo as Array<{ id: string }>;
    const anulada = await cuenta.propietario.post(`${RUTA_DE_NOVEDADES}/${novedad!.id}/anular`, {
      motivo: 'Fecha errónea',
    });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(204);
  });
});

/** La semana del 2 al 8 de marzo con cinco jornales y un pago manual de aguinaldo del período anterior, aprobada. */
async function aprobarLaOrdinariaConAguinaldoPagado(): Promise<void> {
  const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, 0);
  ordinariaId = planilla.id;
  const conceptos = (await cuenta.propietario.get('/api/planilla/conceptos')).cuerpo as Array<{
    id: string;
    codigo: string;
  }>;
  const aguinaldo = conceptos.find(({ codigo }) => codigo === 'AGUINALDO')!;
  const fechas = ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05', '2026-03-06'];
  const pago = {
    trabajadorId: escenario.trabajadorId,
    fecha: '2026-03-04',
    clase: 'monto',
    conceptoId: aguinaldo.id,
    monto: '10.00',
    periodoDePrestacion: '2025-12-01',
  };
  const novedades = [...fechas.map((fecha) => novedadDeDias(escenario, fecha)), pago];
  const registro = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/novedades`, { novedades });
  expect(registro.estado, JSON.stringify(registro.cuerpo)).toBe(201);
  const calculo = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
  expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
  const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/aprobar`, MOTIVO);
  expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
}

describe('el finiquito de punta a punta', () => {
  let finiquitoId: string;

  /** Quien tiene historia anterior al sistema corrige la línea con su motivo: el finiquito sí admite el ajuste. */
  async function corregirLaLineaDeAguinaldo(): Promise<void> {
    const recibos = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${finiquitoId}/recibos`)).cuerpo;
    const linea = recibos[0].lineas.find((l: { naturaleza: string }) => l.naturaleza === 'aguinaldo');
    const ajuste = await cuenta.propietario.patch(
      `${RUTA_DE_PLANILLAS}/${finiquitoId}/recibos/${recibos[0].id}/lineas/${linea.id}`,
      { monto: '1.00', motivo: 'Ese aguinaldo se pagó antes de usar el sistema' },
    );
    expect(ajuste.estado, JSON.stringify(ajuste.cuerpo)).toBe(200);
    const ajustada = ajuste.cuerpo.lineas.find((l: { id: string }) => l.id === linea.id);
    expect(ajustada).toMatchObject({ origen: 'ajuste_manual', monto: '1.00' });
  }

  it('termina, no admite novedades de días, descuenta lo pagado del mismo período y publica las relaciones', async () => {
    const terminada = await terminar({
      causaDeFin: 'fin_de_plazo_u_obra',
      confirmoSinInamovilidad: true,
      confirmoRenunciaEscritaYVoluntaria: true,
    });
    expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
    expect(terminada.cuerpo.avisos).toContain('finiquito_sin_pagar');
    await aprobarLaOrdinariaConAguinaldoPagado();
    const creada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/finiquito`, {
      grupoDePagoId: escenario.grupoDePagoId,
      desde: FIN,
      hasta: FIN,
    });
    finiquitoId = creada.cuerpo.id;
    const dias = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${finiquitoId}/novedades`, {
      novedades: [novedadDeDias(escenario, FIN)],
    });
    expect(dias.estado).toBe(422);
    expect(dias.cuerpo.error.codigo).toBe('novedad_no_admitida_en_finiquito');
    const calculada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${finiquitoId}/calcular`, {});
    expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);

    const computos = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${finiquitoId}/computos-de-finiquito`)).cuerpo;
    const aguinaldoAnterior = computos.find(
      (c: { prestacion: string; periodoDePrestacion: string }) =>
        c.prestacion === 'aguinaldo' && c.periodoDePrestacion === '2025-12-01',
    );
    expect(aguinaldoAnterior).toMatchObject({ yaPagado: '10.00' });
    expect(Number(aguinaldoAnterior.monto)).toBeCloseTo(Math.max(Number(aguinaldoAnterior.calculado) - 10, 0), 2);
    await corregirLaLineaDeAguinaldo();
    const aprobada = await aprobador.post(`${RUTA_DE_PLANILLAS}/${finiquitoId}/aprobar`, MOTIVO);
    expect(aprobada.estado, JSON.stringify(aprobada.cuerpo)).toBe(200);
    const eventos = await comoPropietario<{ relaciones: Array<{ relacionId: string; causaDeFin: string }> }>(
      `select datos->'relacionesLiquidadas' as relaciones from core.registro_de_eventos
        where datos->>'planillaId' = $1 and nombre = 'planilla.planilla_aprobada'`,
      [finiquitoId],
    );
    expect(eventos[0]!.relaciones).toEqual([
      expect.objectContaining({ relacionId: escenario.relacionId, causaDeFin: 'fin_de_plazo_u_obra' }),
    ]);
  });

  it('quien no ve montos recibe los cómputos sin cifras de dinero', async () => {
    const computos = (await sinMontos.get(`${RUTA_DE_PLANILLAS}/${finiquitoId}/computos-de-finiquito`)).cuerpo;
    expect(computos.length).toBeGreaterThan(0);
    for (const computo of computos) {
      expect(computo.diasComputados).not.toBeNull();
      for (const campo of ['baseDeLaVentana', 'salarioUsado', 'salarioAlternativo', 'calculado', 'yaPagado', 'monto']) {
        expect(computo[campo], campo).toBeNull();
      }
    }
  });

  it('la constancia en PDF es del finiquito, exige ver montos y no se guarda en caché', async () => {
    const constancia = (planillaId: string, cliente: ClienteApi) =>
      cliente.get(`${RUTA_DE_PLANILLAS}/${planillaId}/constancias.pdf`);
    const hecha = await constancia(finiquitoId, aprobador);
    expect(hecha.estado).toBe(200);
    expect(hecha.cabeceras['content-type']).toBe('application/pdf');
    expect(hecha.cabeceras['cache-control']).toBe('private, no-store');
    expect((hecha.cuerpo as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
    expect((await constancia(finiquitoId, sinMontos)).estado).toBe(400);
    const ordinaria = await constancia(ordinariaId, aprobador);
    expect(ordinaria.estado).toBe(422);
    expect(ordinaria.cuerpo.error.codigo).toBe('constancia_solo_de_finiquito');
  });

  it('cada impresión de la constancia aprobada queda en la auditoría y desde la segunda es reimpresión', async () => {
    const emisiones = () => emisionesDeLaConstancia(finiquitoId);
    const rastro = () => rastroDeLaConstancia(finiquitoId);
    const previa = (await emisiones())[0]!;
    const antes = previa.impresiones;
    const impresas = (await rastro()).length;

    const otra = await aprobador.get(`${RUTA_DE_PLANILLAS}/${finiquitoId}/constancias.pdf`);

    expect(otra.estado).toBe(200);
    expect((await emisiones())[0]).toMatchObject({ impresiones: antes + 1, version_del_texto: 1 });
    expect(antes).toBeGreaterThanOrEqual(1);
    const actual = (await emisiones())[0]!;
    expect(actual.actualizado_en.getTime()).toBeGreaterThan(previa.actualizado_en.getTime());
    expect(actual.actualizado_por).not.toBeNull();
    expect(actual).toMatchObject({
      ordinaria_citada_numero: previa.ordinaria_citada_numero,
      ordinaria_citada_anio: previa.ordinaria_citada_anio,
    });
    expect(await rastro()).toHaveLength(impresas + 1);
  });

  it('con el finiquito vigente la terminación no se deshace, y el caso de uso lo dice', async () => {
    const rechazada = await cuenta.propietario.post(
      `${RUTA_DE_TRABAJADORES}/${escenario.trabajadorId}/anular-terminacion`,
    );
    expect(rechazada.estado).toBe(422);
    expect(rechazada.cuerpo.error.mensaje).toContain('finiquito vigente');
    const anulado = await aprobador.post(`${RUTA_DE_PLANILLAS}/${finiquitoId}/anular`, { motivo: 'Fecha equivocada' });
    expect(anulado.estado).toBe(200);
  });
});

describe('deshacer una terminación', () => {
  it('pasa por el caso de uso y deja el rastro de cerrar y de reabrir', async () => {
    const terminada = await terminar(
      { causaDeFin: 'renuncia', confirmoSinInamovilidad: true, confirmoRenunciaEscritaYVoluntaria: true },
      indefinidoId,
    );
    expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
    const reabierta = await cuenta.propietario.post(`${RUTA_DE_TRABAJADORES}/${indefinidoId}/anular-terminacion`);
    expect(reabierta.estado, JSON.stringify(reabierta.cuerpo)).toBe(200);
    const rastro = await comoPropietario<{ accion: string }>(
      `select accion from core.auditoria where recurso = 'planilla.trabajadores' and registro_id = $1 order by creado_en`,
      [indefinidoId],
    );
    expect(rastro.map(({ accion }) => accion)).toEqual(expect.arrayContaining(['cerrar', 'reabrir']));
  });
});
