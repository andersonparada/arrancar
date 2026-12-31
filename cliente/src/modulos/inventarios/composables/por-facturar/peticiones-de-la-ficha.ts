import { apiPorFacturar, type EntradaPorFacturar } from '../../servicios/por-facturar.api';
import type { ClaseDeMovimientoPosterior, Posterior } from './detalle-de-la-entrada';
import type { PeticionDeMotivo } from './usar-motivo-de-la-ficha';

export const peticionDeAnular = (entrada: EntradaPorFacturar): PeticionDeMotivo => ({
  titulo: `Anular la entrada n.º ${entrada.numero}`,
  resumen: 'Es para lo que se anotó por error: lo que entró sale de la bodega.',
  textoDelBoton: 'Anular la entrada',
  hecho: 'Entrada anulada.',
  hacer: (motivo) => apiPorFacturar.anular(entrada.id, motivo),
});

const DESHACER: Record<ClaseDeMovimientoPosterior, Omit<PeticionDeMotivo, 'hacer'>> = {
  liga: {
    titulo: 'Quitar la factura',
    resumen: 'La factura y la entrada vuelven a quedar pendientes.',
    textoDelBoton: 'Quitar la factura',
    hecho: 'Factura quitada.',
  },
  baja: {
    titulo: 'Deshacer «No se va a pagar»',
    resumen: 'La deuda vuelve a quedar pendiente de factura.',
    textoDelBoton: 'Deshacer',
    hecho: 'La deuda vuelve a estar pendiente.',
  },
  devolucion: {
    titulo: 'Anular la devolución',
    resumen: 'La mercadería vuelve a la bodega y queda pendiente de factura.',
    textoDelBoton: 'Anular la devolución',
    hecho: 'Devolución anulada.',
  },
};

const HACER: Record<ClaseDeMovimientoPosterior, (id: string, motivo: string) => Promise<unknown>> = {
  liga: (id, motivo) => apiPorFacturar.desligar(id, motivo),
  baja: (id, motivo) => apiPorFacturar.deshacerBaja(id, motivo),
  devolucion: (id, motivo) => apiPorFacturar.anularDevolucion(id, motivo),
};

export const peticionDeDeshacer = ({ clase, id }: Posterior): PeticionDeMotivo => ({
  ...DESHACER[clase],
  hacer: (motivo) => HACER[clase](id, motivo),
});

export const peticionDeCambiarFoto = (hacer: PeticionDeMotivo['hacer']): PeticionDeMotivo => ({
  titulo: 'Cambiar la foto del vale',
  resumen: 'La foto anterior se reemplaza.',
  textoDelBoton: 'Cambiar la foto',
  hecho: 'Foto cambiada.',
  hacer,
});
