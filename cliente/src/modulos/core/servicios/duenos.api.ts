import { clienteHttp, type ClienteHttp } from './cliente-http';

export interface Dueno {
  id: string;
  usuarioId: string;
  usuario: string;
  nombre: string;
  motivo: string;
  designadoEn: string;
}

export interface CandidatoADueno {
  id: string;
  usuario: string;
  nombre: string;
}

export interface DuenosDeUnaEmpresa {
  duenos: Dueno[];
  candidatos: CandidatoADueno[];
}

export interface EmpresaDeLaCuenta {
  cuentaId: string;
  empresaId: string;
}

const rutaDe = ({ cuentaId, empresaId }: EmpresaDeLaCuenta): string =>
  `/plataforma/cuentas/${cuentaId}/empresas/${empresaId}/duenos`;

/** Los dueños de cada empresa: soporte los administra y la empresa solo los ve. */
export class ApiDuenos {
  constructor(private readonly http: ClienteHttp) {}

  empresasDeLaCuenta(cuentaId: string) {
    return this.http.obtener<{ id: string; nombre: string }[]>(`/plataforma/cuentas/${cuentaId}/empresas`);
  }

  listar(empresa: EmpresaDeLaCuenta) {
    return this.http.obtener<DuenosDeUnaEmpresa>(rutaDe(empresa));
  }

  nombrar(empresa: EmpresaDeLaCuenta, datos: { usuarioId: string; motivo: string }) {
    return this.http.crear<{ id: string }>(rutaDe(empresa), datos);
  }

  retirar(empresa: EmpresaDeLaCuenta, retiro: { duenoId: string; motivo: string }) {
    return this.http.crear<void>(`${rutaDe(empresa)}/${retiro.duenoId}/retiro`, { motivo: retiro.motivo });
  }

  deLaEmpresa() {
    return this.http.obtener<Pick<Dueno, 'id' | 'usuario' | 'nombre' | 'designadoEn'>[]>('/duenos-de-la-empresa');
  }
}

export const apiDuenos = new ApiDuenos(clienteHttp);
