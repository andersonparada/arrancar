/** «Esta empresa controla existencias»: el módulo Inventarios contratado y la función encendida (§24.2). */
export interface ControlDeExistencias {
  activo(cuentaId: string): Promise<boolean>;
}
