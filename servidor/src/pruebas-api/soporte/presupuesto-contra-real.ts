import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { documentoDePrueba, RUTA_DOCUMENTOS, type EscenarioDeDocumentos } from './escenario-de-documentos.js';

export const RUTA_DE_PRESUPUESTOS = '/api/presupuestos/presupuestos';
const RUBROS = '/api/presupuestos/rubros';

/** La fila del reporte de un rubro, con lo que miran estas pruebas. */
export interface Fila {
  rubroId: string;
  motivoSinComparar: string | null;
  vigente: string;
  real: string | null;
  disponible: string | null;
  facturadoSinContabilizar: string;
  porMes: { mes: string; real: string | null }[];
  ajustes: { anio: number; monto: string; sumaEnElTotal: boolean }[];
}

interface Origen {
  mide: string;
  conceptoIds?: string[];
  cuentaIds?: string[];
}

/** Lo que hace falta para armar un presupuesto y leerlo contra lo real, sobre un escenario del Libro de compras. */
export function presupuestoContraReal(escenario: () => EscenarioDeDocumentos) {
  const propietario = () => escenario().cuenta.propietario;

  async function creado(ruta: string, cuerpo: Record<string, unknown>): Promise<string> {
    const respuesta = await propietario().post(ruta, cuerpo);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    return (respuesta.cuerpo.id ?? respuesta.cuerpo.documento.id) as string;
  }

  const concepto = () =>
    creado('/api/libro-de-compras/conceptos-de-gasto', {
      ...{ nombre: `Concepto ${randomUUID()}`, tipoPorOmision: 'bien' },
      ...{ esProductoAgropecuario: false, esActivoFijo: false, activo: true },
    });

  async function rubro({ mide, ...origenes }: Origen): Promise<string> {
    const id = await creado(RUBROS, { nombre: `Rubro ${randomUUID()}`, orden: 1, mide });
    const ligados = await propietario().put(`${RUBROS}/${id}/origenes`, origenes);
    expect(ligados.estado, JSON.stringify(ligados.cuerpo)).toBe(200);
    return id;
  }

  async function presupuesto(mesInicial: string, renglones: { rubroId: string; mes: string; monto: string }[]) {
    const id = await creado(RUTA_DE_PRESUPUESTOS, { nombre: `Plan ${randomUUID()}`, mesInicial, meses: 12 });
    for (const renglon of renglones) await creado(`${RUTA_DE_PRESUPUESTOS}/${id}/renglones`, renglon);
    return id;
  }

  const documento = (cambios: Record<string, unknown>) =>
    creado(RUTA_DOCUMENTOS, documentoDePrueba(escenario(), cambios));

  async function reporte(presupuestoId: string) {
    const respuesta = await propietario().get(`${RUTA_DE_PRESUPUESTOS}/${presupuestoId}/contra-real`);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    return respuesta.cuerpo;
  }

  async function fila(presupuestoId: string, rubroId: string): Promise<Fila> {
    const { secciones } = await reporte(presupuestoId);
    const filas = (secciones as { rubros: Fila[] }[]).flatMap((seccion) => seccion.rubros);
    return filas.find((candidata) => candidata.rubroId === rubroId)!;
  }

  return { concepto, rubro, presupuesto, documento, reporte, fila };
}
