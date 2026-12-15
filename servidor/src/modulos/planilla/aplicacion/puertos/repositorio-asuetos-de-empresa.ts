import type { AsuetoDeEmpresa, AsuetoDeEmpresaId } from '../../dominio/asueto-de-empresa.js';

/** Guarda y recupera los asuetos de la empresa para modificarlas. La seguridad por empresa y localidad (RLS) limita lo que se ve. */
export interface RepositorioAsuetosDeEmpresa {
  buscar(id: AsuetoDeEmpresaId): Promise<AsuetoDeEmpresa | null>;
  agregar(asuetoDeEmpresa: AsuetoDeEmpresa): Promise<void>;
  guardar(asuetoDeEmpresa: AsuetoDeEmpresa): Promise<void>;
  eliminar(asuetoDeEmpresa: AsuetoDeEmpresa): Promise<void>;
}
