import { QUETZALES_DEL_CHEQUE } from '../../../dominio/moneda-del-cheque.js';
import type { ChequeParaImprimir } from '../../puertos/impresion-de-cheques.js';

export const CHEQUERA = '00000000-0000-4000-8000-0000000000c1';

/** Un cheque emitido, listo para imprimir, de una chequera suelta; `cambios` ajusta lo que cada prueba necesite. */
export function chequeDe(numero: number, cambios: Partial<ChequeParaImprimir> = {}): ChequeParaImprimir {
  return {
    chequeId: crypto.randomUUID(),
    numero,
    estado: 'emitido',
    impresoEn: null,
    noNegociable: true,
    chequeraId: CHEQUERA,
    serie: null,
    chequeraDeApertura: false,
    formatoDeChequeId: null,
    plantillaDeCheque: 'cheque_suelto',
    versionDePlantilla: 1,
    ajusteDeFormato: {},
    huellaProbada: null,
    movimiento: {
      id: crypto.randomUUID(),
      fecha: '2026-11-18',
      montoCentavos: 112000,
      moneda: QUETZALES_DEL_CHEQUE,
      beneficiario: 'JUAN PÉREZ LÓPEZ',
      conceptoNombre: 'Pago a proveedores',
      referencia: null,
      observaciones: null,
      paraAbonoEnCuenta: false,
      moduloDeOrigen: null,
      elaboro: 'Ana Gómez',
      solicitud: null,
    },
    cuenta: { nombre: 'Operativa', numero: '123-4', banco: 'Banrural' },
    impresiones: 0,
    ...cambios,
  };
}
