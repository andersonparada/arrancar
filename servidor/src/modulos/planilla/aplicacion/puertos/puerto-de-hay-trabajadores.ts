/**
 * Si la empresa tiene algún trabajador, los vea o no el usuario. Sin ninguno Planilla no tiene saldos ni movimientos que
 * decirle a Contabilidad ni a la carga inicial.
 */
export interface HayTrabajadores {
  enLaEmpresa(): Promise<boolean>;
}
