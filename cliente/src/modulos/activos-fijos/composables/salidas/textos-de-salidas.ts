import type { CausaDeDescarte, ConceptoOfrecido } from '../../servicios/bandeja.api';

export const OPCIONES_DE_CAUSA: Record<CausaDeDescarte, string> = {
  saldos_iniciales: 'Ya está en los saldos iniciales',
  gasto: 'Es un gasto',
};

export const AYUDA_DE_SALDOS_INICIALES =
  'Si el bien ya está en los saldos iniciales, el costo no va al gasto: queda en Apertura por regularizar para que su ' +
  'contador lo salde. Lo usual es contra Proveedores, si la deuda quedó dos veces; corríjala también en Cuentas por ' +
  'pagar. Si el bien se cargó como saldo inicial y su balance no lo traía, es contra Puente de apertura, hasta el ' +
  'valor neto cargado.';

export const AYUDA_LARGA_DE_SALDOS_INICIALES = [
  'Por ejemplo, con un bien de Q10,000.00 y Q1,000.00 de depreciación, la partida es por Q9,000.00 y el contador ' +
    'clasifica los Q1,000.00 restantes.',
  'Si el bien nunca estuvo en el balance, es preferible quitar el saldo inicial y capitalizar la factura.',
  'Si anuló una nota de crédito que había aplicado antes del inicio contable, salde este importe contra el gasto ' +
    'que la nota rebajó, si es del mismo ejercicio y su apertura trae resultados. Si es de un ejercicio anterior, ' +
    'contra ajustes de ejercicios anteriores.',
];

export const SIN_CONCEPTOS =
  'No hay conceptos de gasto disponibles. Cree uno en Conceptos de gasto o pídalo a quien administra el Libro de ' +
  'compras.';

/** Las opciones del selector de concepto, por nombre. */
export const opcionesDeConceptos = (conceptos: readonly ConceptoOfrecido[]) =>
  [...conceptos]
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    .map(({ id, nombre }) => ({ valor: id, texto: nombre }));
