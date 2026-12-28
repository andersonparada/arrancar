/** Lo que comparten las pruebas de API de los asuetos de la empresa en la planilla (ASU-EMP). */
import { expect } from 'vitest';
import { configurar } from './planilla-cuadrillas-revision.soporte.js';
import {
  apagarElComplemento,
  crearPlanillaDeLaSemana,
  novedadDeDias,
  prepararPlanilla,
  RUTA_DE_PLANILLAS,
  type EscenarioDePlanilla,
} from './planilla-planillas.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

export const RUTA_DE_ASUETOS = '/api/planilla/asuetos-de-empresa';

export const MOTIVOS = {
  motivoBajoMinimo: 'Acuerdo escrito con la persona',
  motivoSinIgss: 'Por inscribir',
  motivoSinDocumento: 'En trámite',
  motivoDiasSinAnotar: 'No trabajó',
};

export const datosDelAsueto = (fecha: string) => ({
  localidadId: null,
  fecha,
  nombre: `Feria del ${fecha}`,
  repeticion: 'unica',
  mes: null,
  dia: null,
  medioDia: false,
  activo: true,
});

export async function pagado(planillaId: string, clave: string): Promise<string> {
  const [fila] = await comoPropietario<{ monto: string }>(
    `select coalesce(sum(l.monto), 0)::numeric(14,2)::text as monto
       from planilla.lineas_de_recibo l join planilla.recibos r on r.id = l.recibo_id
       join planilla.conceptos c on c.id = l.concepto_id
      where r.planilla_id = $1 and c.clave_de_sistema = $2`,
    [planillaId, clave],
  );
  return fila!.monto;
}

/** Una cuenta nueva con su jornalero de Q128.00, sin complementos ni reserva y sin motivo por días sin anotar. */
export async function prepararAsuetos(entorno: EntornoApi, nombre: string) {
  const cuenta = await darDeAltaCuenta(entorno, {
    nombre,
    usuario: `propietario${nombre.toLowerCase().replaceAll(' ', '')}`,
    modulos: ['terceros', 'planilla'],
  });
  const de = await prepararPlanilla(cuenta, { jornalDelPuesto: '128' });
  await apagarElComplemento(entorno, cuenta);
  await configurar({ entorno, cuenta }, 'planilla.provisiones.indemnizacion', 'ninguna');
  await configurar({ entorno, cuenta }, 'planilla.aprobacion.exigir_motivo_dias_sin_anotar', false);
  await configurar({ entorno, cuenta }, 'planilla.aprobacion.misma_persona', true);
  return { cuenta, de };
}

/** Las acciones de las pruebas sobre la cuenta preparada. */
export function accionesDeAsuetos(preparado: () => { cuenta: CuentaDePrueba; de: EscenarioDePlanilla }) {
  const enLaPlanilla = (id: string, ruta: string, cuerpo: object = {}) =>
    preparado().cuenta.propietario.post(`${RUTA_DE_PLANILLAS}/${id}/${ruta}`, cuerpo);

  async function exito(id: string, ruta: string, cuerpo: object = {}) {
    const respuesta = await enLaPlanilla(id, ruta, cuerpo);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
    return respuesta.cuerpo;
  }

  async function asuetoDeEmpresa(fecha: string): Promise<string> {
    const respuesta = await preparado().cuenta.propietario.post(RUTA_DE_ASUETOS, datosDelAsueto(fecha));
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    return respuesta.cuerpo.id as string;
  }

  /** La planilla de la semana `n` con los días dados, ya calculada. */
  async function calculada(n: number, fechas: string[], grupoDePagoId?: string) {
    const { cuenta, de } = preparado();
    const escenario = { ...de, grupoDePagoId: grupoDePagoId ?? de.grupoDePagoId };
    const planilla = await crearPlanillaDeLaSemana(cuenta, escenario, n);
    if (fechas.length > 0) {
      await exito(planilla.id, 'novedades', { novedades: fechas.map((fecha) => novedadDeDias(de, fecha)) });
    }
    await exito(planilla.id, 'calcular');
    return planilla.id;
  }

  const sinPagar = async (id: string) =>
    (await preparado().cuenta.propietario.get(`${RUTA_DE_PLANILLAS}/${id}/revision`)).cuerpo.asuetosSinPagar as {
      asueto: string;
      septimo: string;
    }[];

  return { enLaPlanilla, exito, asuetoDeEmpresa, calculada, sinPagar };
}
