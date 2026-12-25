import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { nitValido } from './soporte/escenario-de-documentos.js';
import { RUTA_DE_PLANILLAS } from './planilla-planillas.soporte.js';
import {
  altaDeTrabajador,
  fijarReservaFiscal,
  nuevaPersona,
  type EscenarioDeTrabajadores,
} from './planilla-trabajadores.soporte.js';

/**
 * Casos de referencia con las cifras de la ley de 2026 leídas de `parametros_legales`, los datos patronales de una empresa
 * inscrita y la configuración: sueldo mensual y quincenal en mes comercial con IGSS, IRTRA, INTECAP, ISR (C10) y las
 * provisiones, y un jornalero afiliado. Los importes se calcularon a mano (`docs/modulos/diseno-planilla.md` §7 y §22).
 */
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let consecutivo = 0;

beforeAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
  const alta = await entorno.soporte.post('/api/planilla/parametros', {
    clave: 'provision_indemnizacion_fiscal_pct',
    vigenteDesde: '2026-01-01',
    valor: '8.3300',
    fuente: 'Acuerdo de prueba',
  });
  if (alta.estado !== 201) throw new Error(`Cifra: ${alta.estado} ${JSON.stringify(alta.cuerpo)}`);
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Cifras de la ley',
    usuario: 'propietarioleyreferencia',
    modulos: ['terceros', 'planilla'],
  });
  const patronales = await cuenta.propietario.put('/api/planilla/datos-patronales', {
    estadoDeInscripcion: 'inscrita',
    fechaDeTramite: null,
    numeroPatronal: '123456',
    fechaDeInscripcion: '2024-03-01',
    aplicaIrtra: true,
    motivoSinIrtra: null,
    aplicaIntecap: true,
    motivoSinIntecap: null,
    actividadPredeterminada: 'agricola',
    libroDeSalariosAutorizacion: null,
  });
  if (patronales.estado !== 200) throw new Error(`Patronales: ${patronales.estado}`);
  await fijarReservaFiscal(cuenta);
});

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

async function crear(ruta: string, cuerpo: unknown) {
  const respuesta = await cuenta.propietario.post(ruta, cuerpo);
  if (respuesta.estado !== 201) throw new Error(`${ruta}: ${respuesta.estado} ${JSON.stringify(respuesta.cuerpo)}`);
  return respuesta.cuerpo;
}

/** Una persona afiliada al IGSS con sueldo mensual de Q4,000 y el ISR de Q400 al mes, en un grupo de la periodicidad. */
async function sueldoMensual(periodicidad: 'mensual' | 'quincenal') {
  consecutivo += 1;
  const tipos = (await cuenta.propietario.get('/api/empresas/tipos-de-localidad')).cuerpo as Array<{ id: string }>;
  const localidad = await crear('/api/empresas/localidades', {
    codigo: `LEY-${consecutivo}`,
    nombre: `Oficina ${consecutivo}`,
    tipoId: tipos[0]!.id,
    codigoEstablecimientoSat: null,
    nombreComercialSat: null,
    departamentoCodigo: '01',
    municipioCodigo: '01',
    direccion: 'Zona 1',
    activo: true,
  });
  const grupo = await crear('/api/planilla/grupos-de-pago', {
    codigo: `LEY-G${consecutivo}`,
    nombre: `Grupo ${periodicidad} ${consecutivo}`,
    periodicidad,
    fechaAncla: '2026-01-05',
    localidadId: null,
    activo: true,
  });
  const puesto = await crear('/api/planilla/puestos', {
    nombre: `Secretaria ${consecutivo}`,
    descripcion: null,
    departamentoId: null,
    actividad: 'no_agricola',
    tipoDePago: 'sueldo',
    periodicidad,
    salarioBase: '4000',
    unidadDelSalario: 'mes',
    jornada: 'diurna',
    horasSemanales: null,
    destinoDelCosto: 'administracion',
    claseDeTrabajo: 'intelectual',
    naturalezaDeLaLabor: 'permanente',
  });
  const isr = (
    (await cuenta.propietario.get('/api/planilla/conceptos')).cuerpo as Array<{ id: string; codigo: string }>
  ).find(({ codigo }) => codigo === 'ISR')!;
  const escenario: EscenarioDeTrabajadores = {
    localidadId: localidad.id,
    grupoDePagoId: grupo.id,
    puestoId: puesto.id,
    terceroId: await nuevaPersona(cuenta, { nit: nitValido(`${7000000 + consecutivo}`) }),
  };
  const sueldo = puesto.conceptos.map((c: { conceptoId: string; valor: string }) => ({ ...c, consentimientoEn: null }));
  await crear(
    '/api/planilla/trabajadores',
    altaDeTrabajador(escenario, {
      trabajador: { afiliadoIgss: true, numeroDeAfiliacion: `${100000 + consecutivo}`, motivoSinIgss: null },
      relacion: { fechaDeInicio: '2025-01-01', tipoDeContrato: 'indefinido', fechaDeFinEstimada: null },
      condicion: {
        conceptos: [...sueldo, { conceptoId: isr.id, valor: '400', cantidad: null, consentimientoEn: null }],
      },
    }),
  );
  return escenario;
}

/** Crea y calcula la planilla del período y devuelve su único recibo. */
async function calcular(escenario: EscenarioDeTrabajadores, periodo: { desde: string; hasta: string }) {
  const planilla = await crear(RUTA_DE_PLANILLAS, { grupoDePagoId: escenario.grupoDePagoId, ...periodo });
  const calculo = await cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${planilla.id}/calcular`, {});
  expect(calculo.estado, JSON.stringify(calculo.cuerpo)).toBe(200);
  const [recibo] = (await cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${planilla.id}/recibos`)).cuerpo;
  return recibo as { devengado: string; neto: string; lineas: Array<{ codigo: string; monto: string }> };
}

/** Los importes por código de concepto, como texto con dos decimales. */
const montos = (recibo: { lineas: Array<{ codigo: string; monto: string }> }) =>
  Object.fromEntries(recibo.lineas.map(({ codigo, monto }) => [codigo, monto]));

describe('sueldo mensual de Q4,000 en marzo (mes comercial)', () => {
  it('paga sueldo y bonificación, retiene IGSS e ISR, y suma aportes patronales y provisiones exactos', async () => {
    const recibo = await calcular(await sueldoMensual('mensual'), { desde: '2026-03-01', hasta: '2026-03-31' });

    expect(montos(recibo)).toMatchObject({
      SUELDO: '4000.00',
      BONIF_INCENTIVO: '250.00',
      IGSS_LABORAL: '193.20',
      ISR: '400.00',
      IGSS_PATRONAL: '426.80',
      IRTRA: '40.00',
      INTECAP: '40.00',
      PROV_AGUINALDO: '333.33',
      PROV_BONO_14: '333.33',
      PROV_VACACIONES: '166.67',
      PROV_INDEMNIZ: '333.20',
    });
    expect(recibo.devengado).toBe('4250.00');
    expect(recibo.neto).toBe('3656.80');
  });
});

describe('sueldo quincenal de Q2,000 (primera quincena de marzo)', () => {
  it('paga la mitad del mes, con la mitad del ISR y de las cifras de ley', async () => {
    const recibo = await calcular(await sueldoMensual('quincenal'), { desde: '2026-03-01', hasta: '2026-03-15' });

    expect(montos(recibo)).toMatchObject({
      SUELDO: '2000.00',
      BONIF_INCENTIVO: '125.00',
      IGSS_LABORAL: '96.60',
      ISR: '200.00',
      IGSS_PATRONAL: '213.40',
      IRTRA: '20.00',
      INTECAP: '20.00',
      PROV_AGUINALDO: '166.67',
      PROV_BONO_14: '166.67',
      PROV_VACACIONES: '83.33',
      PROV_INDEMNIZ: '166.60',
    });
    expect(recibo.neto).toBe('1828.40');
  });
});

describe('una empresa que no paga IRTRA', () => {
  it('su recibo no lo lleva, con el resto de las cuotas y el neto iguales', async () => {
    const escenario = await sueldoMensual('mensual');
    const patronales = (await cuenta.propietario.get('/api/planilla/datos-patronales')).cuerpo;
    const cambiar = async (cambios: object) => {
      const { registrados, avisos, ...datos } = patronales;
      const respuesta = await cuenta.propietario.put('/api/planilla/datos-patronales', { ...datos, ...cambios });
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    };
    await cambiar({ aplicaIrtra: false, motivoSinIrtra: 'Actividad agrícola, no afecta al impuesto' });

    const recibo = await calcular(escenario, { desde: '2026-05-01', hasta: '2026-05-31' });
    await cambiar({});

    expect(montos(recibo).IRTRA).toBeUndefined();
    expect(montos(recibo)).toMatchObject({ IGSS_PATRONAL: '426.80', INTECAP: '40.00', IGSS_LABORAL: '193.20' });
    expect(recibo.neto).toBe('3656.80');
  });
});

describe('la configuración de la empresa llega al cálculo', () => {
  it('con la indemnización en «ninguna» el recibo no lleva su provisión y lo demás queda igual', async () => {
    const clave = '/api/configuracion/planilla.provisiones.indemnizacion';
    const escenario = await sueldoMensual('mensual');
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: cuenta.empresaId });
    const fijada = await entorno.soporte.put(clave, { nivel: 'empresa', valor: 'ninguna', motivo: 'Prueba' });
    expect(fijada.estado, JSON.stringify(fijada.cuerpo)).toBe(204);

    const recibo = await calcular(escenario, { desde: '2026-04-01', hasta: '2026-04-30' });
    await entorno.soporte.delete(`${clave}?nivel=empresa&motivo=Prueba`);

    expect(montos(recibo).PROV_INDEMNIZ).toBeUndefined();
    expect(montos(recibo)).toMatchObject({ PROV_AGUINALDO: '333.33', IGSS_PATRONAL: '426.80' });
  });
});
