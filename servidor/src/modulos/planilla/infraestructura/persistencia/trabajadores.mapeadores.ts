import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { CuentaBancaria } from '../../dominio/datos-de-trabajador.js';
import { Condicion } from '../../dominio/condicion.js';
import type { ConceptoDeCondicion } from '../../dominio/datos-de-condicion.js';
import { RelacionLaboral } from '../../dominio/relacion-laboral.js';
import { Trabajador } from '../../dominio/trabajador.js';
import type { conceptosDeCondicion } from './conceptos-de-condicion.tablas.js';
import type { condiciones } from './condiciones.tablas.js';
import type { relacionesLaborales } from './relaciones-laborales.tablas.js';
import type { trabajadores } from './trabajadores.tablas.js';

type FilaDeTrabajador = typeof trabajadores.$inferSelect;
type FilaDeRelacion = typeof relacionesLaborales.$inferSelect;
type FilaDeCondicion = typeof condiciones.$inferSelect;
type FilaDeConcepto = typeof conceptosDeCondicion.$inferSelect;

const cuentaDeFila = (fila: FilaDeTrabajador): CuentaBancaria | null =>
  fila.banco && fila.tipoDeCuenta && fila.numeroDeCuenta
    ? { banco: fila.banco, tipoDeCuenta: fila.tipoDeCuenta, numeroDeCuenta: fila.numeroDeCuenta }
    : null;

const columnasDeCuenta = (cuenta: CuentaBancaria | null) => ({
  banco: cuenta?.banco ?? null,
  tipoDeCuenta: cuenta?.tipoDeCuenta ?? null,
  numeroDeCuenta: cuenta?.numeroDeCuenta ?? null,
});

const columnasDeCambioDeCuenta = (cambio: { en: Date; por: string } | null) => ({
  cuentaCambiadaEn: cambio?.en ?? null,
  cuentaCambiadaPor: cambio?.por ?? null,
});

/** Lo que la fila guarda como columnas sueltas y la entidad agrupa: la declaración y el cambio de cuenta. */
const agrupadosDeFila = (fila: FilaDeTrabajador) => ({
  cuenta: cuentaDeFila(fila),
  declaracionDeMayoria: fila.mayoriaDeclaradaPor
    ? { usuarioId: fila.mayoriaDeclaradaPor, fecha: fila.mayoriaDeclaradaEn as Date }
    : null,
  cuentaCambiada: fila.cuentaCambiadaPor ? { en: fila.cuentaCambiadaEn as Date, por: fila.cuentaCambiadaPor } : null,
});

/** Traduce entre la fila de `trabajadores` y la entidad. */
export const mapeadorDeTrabajador = {
  aEntidad(fila: FilaDeTrabajador): Trabajador {
    const {
      creadoEn,
      actualizadoEn,
      creadoPor,
      actualizadoPor,
      cuentaId,
      banco,
      tipoDeCuenta,
      numeroDeCuenta,
      ...resto
    } = fila;
    const { mayoriaDeclaradaPor, mayoriaDeclaradaEn, cuentaCambiadaEn, cuentaCambiadaPor, ...campos } = resto;
    return Trabajador.reconstruir({
      ...campos,
      id: Identificador.desde(fila.id),
      empresaId: Identificador.desde(fila.empresaId),
      ...agrupadosDeFila(fila),
    });
  },

  /** Todo lo que se escribe al insertar: lo que no cambia después (persona, declaración) solo va aquí. */
  aFilaNueva(trabajador: Trabajador): typeof trabajadores.$inferInsert {
    const propias = trabajador.instantanea();
    return {
      ...this.aCambios(trabajador),
      id: propias.id.valor,
      empresaId: propias.empresaId.valor,
      terceroId: propias.terceroId,
      mayoriaDeclaradaPor: propias.declaracionDeMayoria?.usuarioId ?? null,
      mayoriaDeclaradaEn: propias.declaracionDeMayoria?.fecha ?? null,
    };
  },

  /**
   * Lo que se puede actualizar: la base no deja reescribir la persona ni la declaración de mayoría de edad (privilegio por
   * columna), así que esas columnas nunca van en un `update`.
   */
  aCambios(trabajador: Trabajador): Omit<typeof trabajadores.$inferInsert, 'id' | 'empresaId' | 'terceroId'> {
    const { id, empresaId, terceroId, declaracionDeMayoria, cuenta, cuentaCambiada, ...p } = trabajador.instantanea();
    return { ...p, ...columnasDeCuenta(cuenta), ...columnasDeCambioDeCuenta(cuentaCambiada) };
  },
};

/** Traduce entre la fila de `relaciones_laborales` y la entidad. */
export const mapeadorDeRelacion = {
  aEntidad(fila: FilaDeRelacion): RelacionLaboral {
    const { creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos } = fila;
    return RelacionLaboral.reconstruir({
      ...campos,
      id: Identificador.desde(fila.id),
      empresaId: Identificador.desde(fila.empresaId),
    });
  },

  aFila(relacion: RelacionLaboral): typeof relacionesLaborales.$inferInsert {
    const { id, empresaId, ...datos } = relacion.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },
};

const conceptoDe = (fila: FilaDeConcepto): ConceptoDeCondicion => ({
  conceptoId: fila.conceptoId,
  valor: fila.valor,
  cantidad: fila.cantidad,
  consentimientoEn: fila.consentimientoEn,
  delPuesto: fila.delPuesto,
});

/** Traduce entre las filas de `condiciones` y sus conceptos, y la entidad. */
export const mapeadorDeCondicion = {
  aEntidad(fila: FilaDeCondicion, conceptos: FilaDeConcepto[]): Condicion {
    const { creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos } = fila;
    return Condicion.reconstruir({
      ...campos,
      conceptos: conceptos.map(conceptoDe),
      id: Identificador.desde(fila.id),
      empresaId: Identificador.desde(fila.empresaId),
    });
  },

  aFila(condicion: Condicion): typeof condiciones.$inferInsert {
    const { id, empresaId, conceptos: _conceptos, ...datos } = condicion.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aFilasDeConceptos(condicion: Condicion): Array<typeof conceptosDeCondicion.$inferInsert> {
    const { id, empresaId, localidadId, grupoDePagoId, conceptos } = condicion.instantanea();
    return conceptos.map((concepto) => ({
      ...concepto,
      condicionId: id.valor,
      empresaId: empresaId.valor,
      localidadId,
      grupoDePagoId,
    }));
  },
};
