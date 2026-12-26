import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Lo que se pide al registrar a un cliente sin salir de la venta; lo demás se completa en Clientes. */
export interface DatosDeClienteNuevo {
  tipo: 'individual' | 'juridica';
  nombres: string | null;
  apellidos: string | null;
  razonSocial: string | null;
  nit: string | null;
}

export interface ClienteRegistrado {
  id: string;
  nombreMostrar: string;
  nit: string | null;
}

const SIN_LO_DEMAS = {
  nombreComercial: null,
  dpi: null,
  telefono: null,
  whatsapp: null,
  correo: null,
  departamentoCodigo: null,
  municipioCodigo: null,
  direccion: null,
  fotoArchivoId: null,
  notas: null,
  activo: true,
};

/** El alta en el directorio ya como cliente: sin ese papel, la búsqueda de la venta no lo encontraría. */
export class ApiAltaDeCliente {
  constructor(private readonly http: ClienteHttp) {}

  registrar(datos: DatosDeClienteNuevo, confirmarDuplicado: boolean) {
    return this.http.crear<ClienteRegistrado>('/terceros', {
      ...datos,
      ...SIN_LO_DEMAS,
      confirmarDuplicado,
      papel: { tipo: 'cliente', clase: 'directo', activo: true, notas: null },
      contactos: [],
    });
  }

  /** La venta se hace al papel de cliente, que tiene su propio id; el alta solo devuelve el del tercero. */
  async idDeCliente(terceroId: string): Promise<string> {
    const { cliente } = await this.http.obtener<{ cliente: { id: string } | null }>(`/terceros/${terceroId}`);
    if (!cliente) throw new Error('El registro no tiene el papel de cliente.');
    return cliente.id;
  }
}

export const apiAltaDeCliente = new ApiAltaDeCliente(clienteHttp);
