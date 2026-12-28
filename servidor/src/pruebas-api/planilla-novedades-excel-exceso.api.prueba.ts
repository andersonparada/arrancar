import ExcelJS from 'exceljs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { altaDeTrabajador, datosDePuesto, nuevaPersona, prepararEscenario } from './planilla-trabajadores.soporte.js';
import { crearPlanillaDeLaSemana, RUTA_DE_PLANILLAS, type EscenarioDePlanilla } from './planilla-planillas.soporte.js';

/**
 * §26.8, aviso `pago_de_prestacion_excede_lo_debido` con la base real: lo pagado suma el saldo inicial, los recibos de las
 * planillas aprobadas (una sola vez) y las novedades que ninguna planilla aprobada tomó; lo que corresponde se corta en la
 * fecha del pago mientras el período corre. Sueldo de Q3,650 al mes, ingreso el 2025-12-01, aguinaldo del 2025-12-01 al 2026-11-30.
 */
const entorno = usarEntornoApi();
const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const ENCABEZADOS = [
  'Persona',
  'Concepto',
  'Fecha del pago',
  'Monto',
  'Período de la prestación',
  'Observaciones',
  'Planilla',
];
const FUENTE = 'Acuerdo de prueba exceso de prestación';
const BORRAR_CIFRA = `delete from planilla.parametros_legales where fuente = '${FUENTE}'`;
const CLAVE_TOLERANCIA = '/api/configuracion/planilla.prestaciones.tolerar_ultimo_mes_del_periodo';
const MOTIVO = { motivoBajoMinimo: 'Acuerdo de la finca por temporada baja' };
/** Semanas del grupo (la 12 es del 25 al 31 de mayo de 2026; la 38, del 23 al 29 de noviembre; la 41, del 14 al 20 de diciembre). */
const SEMANA = { mayo: 12, noviembre: 38, aprobada: 40, ensayos: 41, borrador: 42 };

let cuenta: CuentaDePrueba;
let escenario: EscenarioDePlanilla;
let aprobador: ClienteApi;
let conSaldo: string;
let sinSaldo: string;
let planillaDeEnsayos: string;
let planillaDeMayo: string;
let terminado: string;
const importadores: ClienteApi[] = [];
let turno = 0;

type Problema = { fila: number; columna: string | null; mensaje: string };

async function archivo(filas: unknown[][]): Promise<Buffer> {
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet('Novedades');
  hoja.addRow(ENCABEZADOS);
  filas.forEach((fila) => hoja.addRow(fila));
  return Buffer.from(await libro.xlsx.writeBuffer());
}

const dia = (texto: string) => new Date(`${texto}T00:00:00Z`);
const PERIODO = dia('2025-12-01');

/** Cada usuario puede importar 10 veces por minuto: se turnan para no toparse con el límite. */
const siguienteImportador = () => importadores[turno++ % importadores.length]!;

const subir = async (datos: { planillaId: string; persona: string; fecha: string; monto: number; ensayo: boolean }) => {
  const { planillaId, persona, fecha, monto, ensayo } = datos;
  const contenido = await archivo([[persona, 'Aguinaldo', dia(fecha), monto, PERIODO, 'Del Excel', null]]);
  const respuesta = await siguienteImportador().subirImagen(
    'POST',
    `${RUTA_DE_PLANILLAS}/${planillaId}/novedades-excel/importar?ensayo=${ensayo}`,
    { nombreArchivo: 'novedades.xlsx', tipoMime: TIPO_XLSX, contenido },
  );
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
};

/** Los avisos de exceso (columna Monto) de un pago probado en ensayo, que no guarda nada. */
const avisosDeExceso = async (datos: { planillaId?: string; persona?: string; fecha?: string; monto: number }) => {
  const cuerpo = await subir({
    planillaId: datos.planillaId ?? planillaDeEnsayos,
    persona: datos.persona ?? conSaldo,
    fecha: datos.fecha ?? '2026-12-15',
    monto: datos.monto,
    ensayo: true,
  });
  expect(cuerpo.errores, JSON.stringify(cuerpo.errores)).toEqual([]);
  return ((cuerpo.avisos ?? []) as Problema[]).filter((aviso) => aviso.columna === 'Monto');
};

/** Un puesto de oficina con sueldo de Q3,650 al mes. */
async function puestoDeSueldo(): Promise<string> {
  const puesto = await cuenta.propietario.post(
    '/api/planilla/puestos',
    datosDePuesto(77, {
      actividad: 'no_agricola',
      tipoDePago: 'sueldo',
      salarioBase: '3650',
      unidadDelSalario: 'mes',
      destinoDelCosto: 'administracion',
      claseDeTrabajo: 'intelectual',
      naturalezaDeLaLabor: 'permanente',
    }),
  );
  if (puesto.estado !== 201) throw new Error(`Puesto: ${puesto.estado} ${JSON.stringify(puesto.cuerpo)}`);
  return puesto.cuerpo.id as string;
}

/** La relación termina el 2026-05-31, antes de que haya recibos. */
async function terminarEl(trabajadorId: string): Promise<void> {
  const terminada = await cuenta.propietario.post(`/api/planilla/trabajadores/${trabajadorId}/terminar`, {
    fechaDeFin: '2026-05-31',
    causaDeFin: 'renuncia',
    constaPorEscrito: true,
    confirmoSinInamovilidad: true,
  });
  expect(terminada.estado, JSON.stringify(terminada.cuerpo)).toBe(200);
}

async function altaConSueldo(puestoId: string): Promise<{ id: string; codigo: string }> {
  const base = { ...escenario, terceroId: await nuevaPersona(cuenta), puestoId };
  const cambios = { relacion: { fechaDeInicio: '2025-12-01', tipoDeContrato: 'indefinido', fechaDeFinEstimada: null } };
  const alta = await cuenta.propietario.post('/api/planilla/trabajadores', altaDeTrabajador(base, cambios));
  if (alta.estado !== 201) throw new Error(`Alta: ${alta.estado} ${JSON.stringify(alta.cuerpo)}`);
  return { id: alta.cuerpo.trabajador.id, codigo: alta.cuerpo.trabajador.codigo };
}

beforeAll(async () => {
  await comoPropietario(BORRAR_CIFRA, []);
  const cifra = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: FUENTE,
  });
  if (cifra.estado !== 201) throw new Error(`Cifra: ${cifra.estado} ${JSON.stringify(cifra.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Exceso de prestación',
    usuario: 'propietarioexcesoprestacion',
    modulos: ['terceros', 'planilla'],
  });
  escenario = (await prepararEscenario(cuenta)) as EscenarioDePlanilla;
  const puestoId = await puestoDeSueldo();
  const primero = await altaConSueldo(puestoId);
  const segundo = await altaConSueldo(puestoId);
  conSaldo = primero.codigo;
  sinSaldo = segundo.codigo;
  const tercero = await altaConSueldo(puestoId);
  terminado = tercero.codigo;
  await terminarEl(tercero.id);
  await cuenta.propietario.put(`/api/empresas/${cuenta.empresaId}/carga-inicial`, { fechaDeInicio: '2026-03-02' });
  const saldo = await cuenta.propietario.post('/api/planilla/saldos-iniciales', {
    trabajadorId: primero.id,
    aguinaldoPagadoDelPeriodo: '2000.00',
    aguinaldoPendienteEnCeroConfirmado: true,
    bono14PendienteEnCeroConfirmado: true,
  });
  expect(saldo.estado, JSON.stringify(saldo.cuerpo)).toBe(201);
  aprobador = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Aprobador',
    apellidos: 'De exceso',
    permisos: [
      'planilla.planillas.ver',
      'planilla.planillas.aprobar',
      'planilla.montos.ver',
      'planilla.grupos-de-pago.ver-todos',
      'empresas.localidades.ver-todas',
    ],
  });
  // Uno por uno: los tres dan el mismo nombre de usuario base y, creados a la vez, pueden chocar (409).
  for (const letra of ['a', 'b', 'c']) {
    importadores.push(
      await crearUsuarioConPermisos(entorno, cuenta, {
        nombres: `Importador${letra}`,
        apellidos: 'De exceso',
        permisos: [
          'planilla.planillas.ver',
          'planilla.novedades.ver',
          'planilla.novedades.crear',
          'planilla.novedades.importar',
          'planilla.montos.ver',
          'planilla.grupos-de-pago.ver-todos',
          'empresas.localidades.ver-todas',
        ],
      }),
    );
  }
  planillaDeMayo = (await crearPlanillaDeLaSemana(cuenta, escenario, SEMANA.mayo)).id;
  planillaDeEnsayos = (await crearPlanillaDeLaSemana(cuenta, escenario, SEMANA.ensayos)).id;
});

afterAll(() => comoPropietario(BORRAR_CIFRA, []));

describe('aviso de pago de más con el saldo inicial y las planillas aprobadas', () => {
  it('con un saldo inicial de Q2,000, una fila de Q1,650 llega justo a lo que corresponde y no avisa; una de Q2,000 avisa en la fila y en Monto', async () => {
    expect(await avisosDeExceso({ monto: 1650 })).toEqual([]);

    const avisos = await avisosDeExceso({ monto: 2000 });

    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toMatchObject({ fila: 2, columna: 'Monto' });
    expect(avisos[0]!.mensaje).toContain('Q4000.00 de Q3650.00');
    expect(avisos[0]!.mensaje).toContain('La diferencia no se descuenta sola');
  });

  it('una novedad que ya tomó una planilla aprobada cuenta una sola vez', async () => {
    const aprobada = await crearPlanillaDeLaSemana(cuenta, escenario, SEMANA.aprobada);
    await subir({ planillaId: aprobada.id, persona: conSaldo, fecha: '2026-12-10', monto: 1000, ensayo: false });
    const calculada = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${aprobada.id}/calcular`, {});
    expect(calculada.estado, JSON.stringify(calculada.cuerpo)).toBe(200);
    const aprobacion = await aprobador.post(`${RUTA_DE_PLANILLAS}/${aprobada.id}/aprobar`, MOTIVO);
    expect(aprobacion.estado, JSON.stringify(aprobacion.cuerpo)).toBe(200);

    expect(await avisosDeExceso({ monto: 600 })).toEqual([]);
    expect(await avisosDeExceso({ monto: 700 })).toHaveLength(1);
  });

  it('una novedad de una planilla anulada o en borrador cuenta como pendiente mientras siga vigente', async () => {
    const borrador = await crearPlanillaDeLaSemana(cuenta, escenario, SEMANA.borrador);
    await subir({ planillaId: borrador.id, persona: conSaldo, fecha: '2026-12-22', monto: 100, ensayo: false });
    expect(await avisosDeExceso({ monto: 500 })).toEqual([]);

    await comoPropietario(`update planilla.planillas set estado = 'anulada' where id = $1`, [borrador.id]);

    expect(await avisosDeExceso({ monto: 600 })).toHaveLength(1);
    expect(await avisosDeExceso({ monto: 500 })).toEqual([]);
  });
});

describe('aviso de pago de más según la fecha del pago', () => {
  it('un anticipo de todo el aguinaldo en mayo pasa de lo ganado a la fecha; uno de Q1,000 no avisa de exceso', async () => {
    const planillaId = planillaDeMayo;

    const avisos = await avisosDeExceso({ planillaId, persona: sinSaldo, fecha: '2026-05-31', monto: 3650 });
    const menor = await avisosDeExceso({ planillaId, persona: sinSaldo, fecha: '2026-05-31', monto: 1000 });

    expect(avisos).toHaveLength(1);
    expect(avisos[0]!.mensaje).toContain('Q3650.00 de Q1820.00');
    expect(avisos[0]!.mensaje).toContain('30/11/2026');
    expect(menor).toEqual([]);
  });

  it('en noviembre se compara con el período completo; sin la tolerancia, con lo ganado a la fecha', async () => {
    const planillaId = (await crearPlanillaDeLaSemana(cuenta, escenario, SEMANA.noviembre)).id;
    const pago = { planillaId, persona: sinSaldo, fecha: '2026-11-25', monto: 3650 };
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });

    expect(await avisosDeExceso(pago)).toEqual([]);
    const apagada = await entorno.soporte.put(CLAVE_TOLERANCIA, { nivel: 'empresa', valor: false, motivo: 'Prueba' });
    expect(apagada.estado, JSON.stringify(apagada.cuerpo)).toBe(204);
    const avisos = await avisosDeExceso(pago);
    await entorno.soporte.delete(`${CLAVE_TOLERANCIA}?nivel=empresa&motivo=Prueba`);

    expect(avisos).toHaveLength(1);
    expect(avisos[0]!.mensaje).toContain('Q3650.00 de Q3600.00');
  });

  it('con la relación terminada el 2026-05-31, un pago de Q2,000 el último día avisa con el mensaje de período cerrado', async () => {
    const avisos = await avisosDeExceso({
      planillaId: planillaDeMayo,
      persona: terminado,
      fecha: '2026-05-31',
      monto: 2000,
    });

    expect(avisos).toHaveLength(1);
    expect(avisos[0]!.mensaje).toContain('Q2000.00 de Q1820.00');
    expect(avisos[0]!.mensaje).toContain('La diferencia no se descuenta sola');
  });
});
