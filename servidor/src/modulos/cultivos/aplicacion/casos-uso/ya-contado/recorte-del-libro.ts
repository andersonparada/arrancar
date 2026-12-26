import type { VistaDeAsignaciones } from '../../dto/asignacion.dto.js';
import type { CompraYaContadaDto } from '../../dto/compra-ya-contada.dto.js';

/** La marca sin lo que dice del documento: el número y el proveedor son del Libro de compras. */
export const sinElDocumento = (marca: CompraYaContadaDto): CompraYaContadaDto => ({
  ...marca,
  documento: null,
  proveedorNombre: null,
});

/** Para quien no puede ver el Libro de compras, el documento, su número y el proveedor van nulos. */
export const segunElLibro = (marca: CompraYaContadaDto, vista: Pick<VistaDeAsignaciones, 'libro'>) =>
  vista.libro === 'permitido' ? marca : { ...sinElDocumento(marca), documentoDeCompraId: null };
