/** Lo que se recibe para marcar que una parte de una línea de compra ya estaba en el saldo inicial de un ciclo. */
export interface SolicitudDeCompraYaContada {
  lineaId: string;
  cicloId: string;
  monto: string;
  /** Confirma que es correcto marcar más de lo anotado en «Ya gastado». */
  confirmarMayorQueElSaldo: boolean;
}

export interface AvisoDeYaContado {
  codigo: 'ya_contado_pasa_del_saldo_inicial' | 'ya_contado_sin_partida';
  mensaje: string;
}

export interface CompraYaContadaDto {
  id: string;
  cicloId: string;
  cicloCodigo: string;
  localidadId: string;
  /** Nulos si quien mira no puede ver el Libro de compras. */
  documentoDeCompraId: string | null;
  documento: string | null;
  proveedorNombre: string | null;
  fechaDelOrigen: string;
  monto: string;
  estado: 'vigente' | 'anulada';
  registradoEn: string;
  registradoPorNombre: string | null;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  avisos: AvisoDeYaContado[];
}

export interface FiltrosDeComprasYaContadas {
  cicloId?: string | undefined;
  localidadId?: string | undefined;
  incluirAnuladas?: boolean | undefined;
}

/** Un ciclo donde se puede marcar: lo que se anotó en «Ya gastado» y lo que ya se marcó de ello. */
export interface CicloConSaldoDto {
  cicloId: string;
  localidadId: string;
  codigo: string;
  nombre: string;
  fechaDeCorte: string;
  saldo: string;
  yaMarcado: string;
  renglones: { rubroNombre: string; monto: string }[];
}

/** Todo lo que la ventana «Este gasto ya está contado» necesita antes de escribir el monto. */
export interface OpcionesDeYaContadoDto {
  /** Lo que queda por asignar o marcar de la línea, y si incluye IVA que no se acredita. */
  porAsignar: string;
  conIva: boolean;
  /** Se pide confirmar o se rechaza al pasar del saldo. */
  alPasarDelSaldo: 'avisar' | 'bloquear';
  /** Por qué no se puede marcar (pasó el plazo); nulo si se puede. */
  impedimento: string | null;
  cargaCerrada: boolean;
  /** La mayor entre la emisión y el inicio de la empresa. */
  fechaDeEfecto: string;
  /** Si el mes de esa fecha ya está cerrado en Contabilidad: el primer día abierto. */
  primerDiaAbierto: string | null;
  ciclos: CicloConSaldoDto[];
}
