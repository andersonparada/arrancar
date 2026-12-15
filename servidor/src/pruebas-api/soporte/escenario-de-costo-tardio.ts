/**
 * Ayudantes de las pruebas de las divisiones de ciclo de Cultivos (CU-6d y CU-6e): ciclos de 4,000 m² con costos
 * asignados, la división de 1,000 m² y la configuración de la política del costo tardío.
 */
import { expect } from 'vitest';
import type { EntornoApi } from './entorno-api.js';
import { crearLocalidadDePrueba } from './escenario-de-parcelas.js';
import {
  RUTA_DE_ASIGNACIONES,
  cuerpoDeAsignacion,
  propietarioDe,
  registrarFactura,
  type EscenarioDeAsignaciones,
} from './escenario-de-asignaciones.js';
import { RUTA_DE_CICLOS, crearParcelaSembrable, cuerpoDeCiclo } from './escenario-de-ciclos.js';

export const FECHA_DEL_COSTO = '2026-03-10';
export const FECHA_DE_LA_DIVISION = '2026-07-01';
export const RUTA_DE_DIVISIONES = '/api/cultivos/divisiones';
export const VARIABLE_DE_POLITICA = 'cultivos.divisiones.costo_anterior_a_la_division';

export interface OpcionesDeAsignacion {
  fecha?: string;
  localidadId?: string;
  rubroId?: string;
}

export interface CicloDePrueba {
  localidadId: string;
  parcelaId: string;
  cicloId: string;
}

/** Los ayudantes de un escenario de asignaciones: cada ciclo va en su propia localidad. */
export function ayudantesDeDivision(e: EscenarioDeAsignaciones) {
  let contador = 0;
  const propietario = () => propietarioDe(e);

  /** Asigna Q`monto` a un ciclo (o a la bolsa) con la fecha del documento dada, en el rubro del escenario o el pedido. */
  async function asignar(cicloId: string | null, monto: string, opciones: OpcionesDeAsignacion = {}) {
    const { fecha = FECHA_DEL_COSTO, localidadId, rubroId = e.rubroId } = opciones;
    const { lineaId } = await registrarFactura(e, { fechaEmision: fecha, fechaRecepcion: fecha });
    const cambios = { origen: 'linea_de_compra', origenId: lineaId, monto, cicloId, localidadId, rubroId };
    return propietario().post(RUTA_DE_ASIGNACIONES, cuerpoDeAsignacion(e, cambios));
  }

  /** Un rubro nuevo de la empresa. */
  async function crearRubro(nombre: string): Promise<string> {
    const creado = await propietario().post('/api/cultivos/rubros', { nombre, orden: 5, activo: true });
    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
    return creado.cuerpo.id as string;
  }

  /** Un ciclo anual de 4,000 m², sin costos, en una localidad nueva. */
  async function cicloSinCosto(): Promise<CicloDePrueba> {
    contador += 1;
    const localidadId = await crearLocalidadDePrueba(propietario(), `DVT-${contador}`);
    const escenario = { ...e.siembras, localidadId };
    const parcelaId = await crearParcelaSembrable(escenario, { codigo: `DT-${contador}`, uso: 'cultivo_anual' });
    const ciclo = await propietario().post(
      RUTA_DE_CICLOS,
      cuerpoDeCiclo(escenario, parcelaId, {
        codigo: `DVT-C${contador}`,
        fechaDeSiembraPlaneada: '2026-02-01',
        parcelas: [{ parcelaId, cantidad: '4000', unidad: 'm2' }],
      }),
    );
    expect(ciclo.estado, JSON.stringify(ciclo.cuerpo)).toBe(201);
    return { localidadId, parcelaId, cicloId: ciclo.cuerpo.id as string };
  }

  /** Un ciclo con Q`monto` asignados: la asignación lo deja en curso, listo para dividir. */
  async function cicloConCosto(monto = '100'): Promise<CicloDePrueba & { asignacionId: string }> {
    const ciclo = await cicloSinCosto();
    const asignada = await asignar(ciclo.cicloId, monto);
    expect(asignada.estado, JSON.stringify(asignada.cuerpo)).toBe(201);
    return { ...ciclo, asignacionId: asignada.cuerpo.id as string };
  }

  const cuerpoDeDivision = (parcelaId: string, cambios: Record<string, unknown> = {}) => ({
    fecha: FECHA_DE_LA_DIVISION,
    codigo: `DVT-N${(contador += 1)}`,
    nombre: 'Milpa para silo',
    parcelas: [{ parcelaId, cantidad: '1000', unidad: 'm2' }],
    ...cambios,
  });

  /** Divide el ciclo (1,000 m² de 4,000) y devuelve la división. */
  async function dividir(origen: CicloDePrueba, cambios: Record<string, unknown> = {}) {
    const respuesta = await propietario().post(
      `${RUTA_DE_CICLOS}/${origen.cicloId}/dividir`,
      cuerpoDeDivision(origen.parcelaId, cambios),
    );
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    return respuesta.cuerpo as { id: string; cicloNuevoId: string; politicaDeCostoTardio: string };
  }

  /** Las filas del auxiliar de un ciclo. */
  async function filasDe(cicloId: string) {
    const costos = await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}/costos`);
    expect(costos.estado, JSON.stringify(costos.cuerpo)).toBe(200);
    return costos.cuerpo.filas as Array<{
      id: string;
      origen: string;
      rubroId: string;
      monto: string;
      fecha: string;
      fechaDelHecho: string;
      esReversa: boolean;
      traslado: {
        divisionId: string;
        tipo: string;
        esDeRedondeo: boolean;
        otroCicloId: string;
        otroCicloNombre: string;
        causa: { origen: string; fechaDelHecho: string } | null;
      } | null;
    }>;
  }

  /** Lo que ha movido el ciclo por traslados (con signo), en centavos, por rubro. */
  async function trasladosDe(cicloId: string): Promise<Map<string, number>> {
    const porRubro = new Map<string, number>();
    for (const fila of await filasDe(cicloId)) {
      if (fila.origen !== 'traslado_entre_ciclos') continue;
      porRubro.set(fila.rubroId, (porRubro.get(fila.rubroId) ?? 0) + Math.round(Number(fila.monto) * 100));
    }
    for (const [rubroId, centavos] of porRubro) if (centavos === 0) porRubro.delete(rubroId);
    return porRubro;
  }

  /** El costo real del ciclo en centavos. */
  async function costoRealDe(cicloId: string): Promise<number> {
    const costos = await propietario().get(`${RUTA_DE_CICLOS}/${cicloId}/costos`);
    return Math.round(Number(costos.cuerpo.costoReal) * 100);
  }

  return {
    asignar,
    crearRubro,
    cicloSinCosto,
    cicloConCosto,
    cuerpoDeDivision,
    dividir,
    filasDe,
    trasladosDe,
    costoRealDe,
  };
}

/** Fija la política del costo tardío en la empresa (con motivo, porque la variable es auditada). */
export async function fijarPoliticaDeCostoTardio(
  entorno: EntornoApi,
  empresaId: string,
  valor: 'repartir' | 'al_origen',
) {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId });
  const respuesta = await entorno.soporte.put(`/api/configuracion/${VARIABLE_DE_POLITICA}`, {
    nivel: 'empresa',
    valor,
    motivo: `Prueba de ${valor}`,
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(204);
}
