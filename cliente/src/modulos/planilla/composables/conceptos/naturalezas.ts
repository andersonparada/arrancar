import type { TipoDeConcepto } from '../../servicios/conceptos.api';

/** Una naturaleza como se ofrece al elegirla; el servidor decide qué afecta y valida que su tipo concuerde. */
export interface NaturalezaParaElegir {
  clave: string;
  tipo: TipoDeConcepto;
  nombre: string;
  /** Solo la pone el motor: ninguna empresa crea conceptos propios con ella. */
  soloDeSistema: boolean;
}

const propia = (clave: string, tipo: TipoDeConcepto, nombre: string): NaturalezaParaElegir => ({
  clave,
  tipo,
  nombre,
  soloDeSistema: false,
});
const deSistema = (clave: string, tipo: TipoDeConcepto, nombre: string): NaturalezaParaElegir => ({
  clave,
  tipo,
  nombre,
  soloDeSistema: true,
});

/** El catálogo de naturalezas de `docs/modulos/diseno-planilla.md` §3.2, con los mismos nombres que el servidor. */
export const NATURALEZAS: NaturalezaParaElegir[] = [
  propia('salario_ordinario', 'ingreso', 'Salario ordinario (sueldo, jornal, destajo, séptimo día y asuetos)'),
  propia('salario_extraordinario', 'ingreso', 'Salario extraordinario (horas extra)'),
  propia('comision', 'ingreso', 'Comisión'),
  propia('especie_alimentos_campo', 'ingreso', 'Alimentos al trabajador del campo (en especie)'),
  propia('ventaja_economica', 'ingreso', 'Ventaja económica (vivienda, ración u otra)'),
  propia('bonificacion_voluntaria', 'ingreso', 'Bonificación voluntaria'),
  deSistema('bonificacion_incentivo', 'ingreso', 'Bonificación incentivo de ley'),
  propia('bonificacion_productividad_documentada', 'ingreso', 'Bonificación de productividad documentada'),
  propia('vacaciones_gozadas', 'ingreso', 'Vacaciones gozadas'),
  propia('vacaciones_compensadas', 'ingreso', 'Vacaciones compensadas (al terminar la relación)'),
  propia('aguinaldo', 'ingreso', 'Aguinaldo'),
  propia('bono_14', 'ingreso', 'Bono 14'),
  propia('indemnizacion', 'ingreso', 'Indemnización'),
  propia('complemento_de_subsidio', 'ingreso', 'Complemento del subsidio del IGSS'),
  propia('reembolso', 'ingreso', 'Reembolso (viáticos liquidados con documentos)'),
  deSistema('condonacion_de_deuda', 'ingreso', 'Condonación de una deuda con el patrono (ingreso que no se repite)'),
  deSistema('reintegro_de_descuento', 'ingreso', 'Reintegro de un descuento'),
  deSistema('condonacion_aplicada', 'descuento', 'Condonación aplicada (cobra la deuda perdonada)'),
  deSistema('igss_laboral', 'descuento', 'Cuota laboral del IGSS'),
  deSistema('isr', 'descuento', 'ISR retenido'),
  propia('embargo_alimentos', 'descuento', 'Embargo por alimentos'),
  propia('embargo_judicial', 'descuento', 'Embargo judicial'),
  propia('anticipo', 'descuento', 'Anticipo de salario'),
  propia('prestamo_de_tercero', 'descuento', 'Préstamo de tercero'),
  propia('cuota_sindical', 'descuento', 'Cuota sindical'),
  propia('otro_descuento_voluntario', 'descuento', 'Otro descuento voluntario'),
  propia('ajuste_de_neto', 'descuento', 'Ajuste del neto'),
  deSistema('igss_laboral_asumida', 'aporte_patronal', 'Cuota laboral del IGSS asumida por el patrono'),
  deSistema('igss_patronal', 'aporte_patronal', 'Cuota patronal del IGSS'),
  deSistema('irtra', 'aporte_patronal', 'Aporte al IRTRA'),
  deSistema('intecap', 'aporte_patronal', 'Aporte al INTECAP'),
  deSistema('provision_aguinaldo', 'provision', 'Provisión de aguinaldo'),
  deSistema('provision_bono_14', 'provision', 'Provisión de bono 14'),
  deSistema('provision_vacaciones', 'provision', 'Provisión de vacaciones'),
  deSistema('provision_indemnizacion', 'provision', 'Provisión de indemnización'),
  deSistema('provision_cuotas_omitidas', 'provision', 'Provisión de cuotas omitidas (sin IGSS)'),
];

export const NOMBRES_DE_TIPO: Record<TipoDeConcepto, string> = {
  ingreso: 'Ingresos',
  descuento: 'Descuentos',
  aporte_patronal: 'Aportes patronales',
  provision: 'Provisiones',
};

export const ORDEN_DE_TIPOS: TipoDeConcepto[] = ['ingreso', 'descuento', 'aporte_patronal', 'provision'];

/** El nombre legible de una naturaleza; si el servidor trae una que este catálogo no conoce, se muestra su clave. */
export function nombreDeNaturaleza(clave: string): string {
  return NATURALEZAS.find((naturaleza) => naturaleza.clave === clave)?.nombre ?? clave;
}

/** El tipo de una naturaleza, o `null` si no está en el catálogo. */
export function tipoDeNaturaleza(clave: string | null): TipoDeConcepto | null {
  return NATURALEZAS.find((naturaleza) => naturaleza.clave === clave)?.tipo ?? null;
}

const porNombre = (a: NaturalezaParaElegir, b: NaturalezaParaElegir) => a.nombre.localeCompare(b.nombre, 'es');

/**
 * Las naturalezas que se pueden elegir, agrupadas por tipo y por nombre dentro de cada grupo. Las que solo pone el
 * motor no se ofrecen, salvo la que el concepto ya tiene (para verla al editar uno de sistema).
 */
export function opcionesDeNaturaleza(actual: string | null) {
  return ORDEN_DE_TIPOS.flatMap((tipo) =>
    NATURALEZAS.filter((n) => n.tipo === tipo && (!n.soloDeSistema || n.clave === actual))
      .sort(porNombre)
      .map((n) => ({ valor: n.clave, texto: n.nombre, grupo: NOMBRES_DE_TIPO[tipo] })),
  );
}
