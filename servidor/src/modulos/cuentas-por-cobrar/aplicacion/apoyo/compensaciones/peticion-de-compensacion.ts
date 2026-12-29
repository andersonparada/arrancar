import { createHash } from 'node:crypto';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { TipoDeRespaldo } from '../../../dominio/compensaciones/compensacion.js';
import type { LineaPorCompensar } from '../../../dominio/compensaciones/reglas.js';

export interface PeticionDeCompensacion {
  clienteId: string;
  proveedorId: string;
  fecha?: string | undefined;
  referenciaDelAcuerdo: string;
  tipoDeRespaldo: TipoDeRespaldo;
  numeroDeRespaldo?: string | undefined;
  fechaDeRespaldo?: string | undefined;
  motivoDeLaFecha?: string | undefined;
  observaciones?: string | undefined;
  porCobrar: Array<{ cargoId: string; monto: string }>;
  porPagar: Array<{ cargoId: string; monto: string }>;
  confirmoSinRetencionPorCobrar: boolean;
  confirmoSinRetencionPorPagar: boolean;
  /** Se vio el aviso del umbral de bancarización y se compensa de todos modos. */
  confirmoElUmbral: boolean;
  claveDeIdempotencia: string;
}

/** La petición ya fechada y en centavos. */
export interface CompensacionPorRegistrar extends Omit<PeticionDeCompensacion, 'porCobrar' | 'porPagar' | 'fecha'> {
  fecha: string;
  porCobrar: LineaPorCompensar[];
  porPagar: LineaPorCompensar[];
}

const enCentavos = (lineas: PeticionDeCompensacion['porCobrar']): LineaPorCompensar[] =>
  lineas.map(({ cargoId, monto }) => ({ cargoId, montoCentavos: aCentavos(monto) }));

export const porRegistrar = (pedido: PeticionDeCompensacion, hoy: string): CompensacionPorRegistrar => ({
  ...pedido,
  fecha: pedido.fecha ?? hoy,
  porCobrar: enCentavos(pedido.porCobrar),
  porPagar: enCentavos(pedido.porPagar),
});

/** Las confirmaciones no son contenido: confirmar tras un aviso es reintentar lo mismo. */
const FUERA_DE_LA_HUELLA = [
  'claveDeIdempotencia',
  'confirmoSinRetencionPorCobrar',
  'confirmoSinRetencionPorPagar',
  'confirmoElUmbral',
];

/** Con las llaves ordenadas: el orden en que llegan los campos no cambia la huella. */
const canonico = (valor: unknown): string =>
  JSON.stringify(valor, (_llave, dato: unknown) =>
    dato && typeof dato === 'object' && !Array.isArray(dato)
      ? Object.fromEntries(Object.entries(dato).sort(([a], [b]) => a.localeCompare(b)))
      : dato,
  );

export function huellaDeCompensacion(pedido: PeticionDeCompensacion): string {
  const contenido = Object.entries(pedido).filter(([llave]) => !FUERA_DE_LA_HUELLA.includes(llave));
  return createHash('sha256')
    .update(canonico(Object.fromEntries(contenido)))
    .digest('hex');
}
