import { tablaDeAntiguedad } from './tablas-al-corte';

export const cliente = { clienteId: 'c1', clienteNombre: 'Ana', nit: null };

export const encabezado = { filtros: 'Cliente: todos', notas: [] };
export const sinDeMas = { documentos: 0, monto: '0.00' };

export const antiguedad = (prescrito: string) =>
  tablaDeAntiguedad({
    ...encabezado,
    cobradoDeMas: sinDeMas,
    corte: '2026-12-22',
    excluido: { porCobrar: '10.00', aFavor: '0.00' },
    avisoDePrescripcion: 'Podría estar prescrita.',
    tramos: ['Sin vencer', '1 a 30 días'],
    filas: [
      {
        ...cliente,
        clase: 'formal',
        porTramo: ['1.00', '2.00'],
        total: '3.00',
        aFavor: '0.00',
        documentosQuePodrianEstarPrescritos: 0,
        montoQuePodriaEstarPrescrito: '0.00',
        devueltoDeCheques: '0.00',
      },
    ],
    totales: {
      porTramo: ['1.00', '2.00'],
      total: '3.00',
      aFavor: '0.00',
      montoQuePodriaEstarPrescrito: prescrito,
      devueltoDeCheques: '0.00',
    },
  });
