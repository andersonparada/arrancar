import type { Renglon } from '../../servicios/presupuestos.api';

export const renglonDePrueba = (cambios: Partial<Renglon> = {}): Renglon => ({
  ...{ id: 'r1', rubroId: 'luz', rubroNombre: 'Luz', mide: 'gasto', mes: '2027-01-01', descripcion: null },
  ...{ cantidad: null, costoUnitario: null, mesesParaPagar: 0, monto: '500.00', montoVigente: '500.00' },
  ...cambios,
});
