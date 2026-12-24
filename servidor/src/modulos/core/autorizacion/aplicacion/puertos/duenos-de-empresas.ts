/** Un dueño vigente, con lo que se muestra de él. */
export interface DuenoDto {
  id: string;
  usuarioId: string;
  usuario: string;
  nombre: string;
  motivo: string;
  designadoEn: Date;
}

/** Quien trabaja en la empresa y se puede nombrar. */
export interface CandidatoADueno {
  id: string;
  usuario: string;
  nombre: string;
}

export interface NuevoDueno {
  empresaId: string;
  usuarioId: string;
  motivo: string;
  designadoPor: string;
}

/** Lo que los módulos preguntan sobre los dueños; se responde dentro de la unidad de trabajo en curso. */
export interface DuenosDeEmpresas {
  /**
   * Si el usuario de la transacción es dueño vigente de la empresa activa, está activo, tiene acceso y cambió él mismo
   * su contraseña después de ser nombrado. La fila queda bloqueada hasta el final: un retiro no se cruza.
   */
  elUsuarioPuedeActuarSolo(): Promise<boolean>;
}

export interface RepositorioDeDuenos {
  vigentes(empresaId: string): Promise<DuenoDto[]>;
  candidatos(empresaId: string): Promise<CandidatoADueno[]>;
  agregar(dueno: NuevoDueno): Promise<string>;
  retirar(id: string, retiro: { motivo: string; retiradoPor: string }): Promise<void>;
}

/** Las empresas de una cuenta, vistas desde soporte. */
export interface EmpresasDeLaCuenta {
  listar(cuentaId: string): Promise<{ id: string; nombre: string }[]>;
}
