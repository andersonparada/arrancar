/**
 * La estructura de los XML que se escriben y se leen: qué elementos hay, en qué orden y con qué atributos. Es una tabla
 * propia (los esquemas publicados tienen licencia GPL y no se copian). Todo está **por confirmar** contra el esquema
 * vigente de la SAT; el núcleo del catálogo lo frena para la operación real.
 */
export interface Elemento {
  nombre: string;
  atributos?: readonly string[];
  opcionales?: readonly string[];
  /** Lleva texto en vez de hijos. */
  texto?: true;
  /** El único texto que se admite. */
  valor?: string;
  /** Atributos que solo admiten ese valor. */
  fijos?: Readonly<Record<string, string>>;
  hijos?: readonly Hijo[];
}

export interface Hijo {
  elemento: Elemento;
  veces: 'uno' | 'opcional' | 'varios';
}

export const ESPACIOS_DE_NOMBRES: Readonly<Record<string, string>> = {
  dte: 'http://www.sat.gob.gt/dte/fel/0.2.0',
  cno: 'http://www.sat.gob.gt/face2/ComplementoReferenciaNota/0.1.0',
  cfc: 'http://www.sat.gob.gt/dte/fel/CompCambiaria/0.1.0',
};

/** La anulación usa el prefijo `dte` con otro espacio de nombres. */
export const ESPACIO_DE_LA_ANULACION = 'http://www.sat.gob.gt/dte/fel/0.1.0';

const uno = (elemento: Elemento): Hijo => ({ elemento, veces: 'uno' });
const opcional = (elemento: Elemento): Hijo => ({ elemento, veces: 'opcional' });
const varios = (elemento: Elemento): Hijo => ({ elemento, veces: 'varios' });
const texto = (nombre: string): Elemento => ({ nombre, texto: true });
const grupo = (nombre: string, ...hijos: Hijo[]): Elemento => ({ nombre, hijos });

const direccion = (nombre: string) =>
  grupo(
    nombre,
    ...['Direccion', 'CodigoPostal', 'Municipio', 'Departamento', 'Pais'].map((parte) => uno(texto(`dte:${parte}`))),
  );

const emisor: Elemento = {
  nombre: 'dte:Emisor',
  atributos: ['AfiliacionIVA', 'CodigoEstablecimiento', 'NITEmisor', 'NombreComercial', 'NombreEmisor'],
  hijos: [uno(direccion('dte:DireccionEmisor'))],
};

const frase: Elemento = {
  nombre: 'dte:Frase',
  atributos: ['TipoFrase', 'CodigoEscenario'],
  opcionales: ['NumeroResolucion', 'FechaResolucion'],
};

/** La primera versión solo emite IVA: uno por línea y un solo total, para que nada se lea «el primero y ya». */
const impuesto = grupo(
  'dte:Impuesto',
  uno({ ...texto('dte:NombreCorto'), valor: 'IVA' }),
  ...['CodigoUnidadGravable', 'MontoGravable', 'MontoImpuesto'].map((n) => uno(texto(`dte:${n}`))),
);

const item: Elemento = {
  nombre: 'dte:Item',
  atributos: ['BienOServicio', 'NumeroLinea'],
  hijos: [
    ...['Cantidad', 'UnidadMedida', 'Descripcion', 'PrecioUnitario', 'Precio', 'Descuento'].map((n) =>
      uno(texto(`dte:${n}`)),
    ),
    opcional(grupo('dte:Impuestos', uno(impuesto))),
    uno(texto('dte:Total')),
  ],
};

const totales = grupo(
  'dte:Totales',
  opcional(
    grupo(
      'dte:TotalImpuestos',
      uno({
        nombre: 'dte:TotalImpuesto',
        atributos: ['NombreCorto', 'TotalMontoImpuesto'],
        fijos: { NombreCorto: 'IVA' },
      }),
    ),
  ),
  uno(texto('dte:GranTotal')),
);

const referencia: Elemento = {
  nombre: 'cno:ReferenciasNota',
  atributos: [
    'Version',
    'NumeroAutorizacionDocumentoOrigen',
    'SerieDocumentoOrigen',
    'NumeroDocumentoOrigen',
    'FechaEmisionDocumentoOrigen',
    'MotivoAjuste',
  ],
};

const abono = grupo(
  'cfc:Abono',
  ...['NumeroAbono', 'FechaVencimiento', 'MontoAbono'].map((n) => uno(texto(`cfc:${n}`))),
);

const complemento: Elemento = {
  nombre: 'dte:Complemento',
  atributos: ['NombreComplemento', 'URIComplemento'],
  hijos: [
    opcional(referencia),
    opcional({ nombre: 'cfc:AbonosFacturaCambiaria', atributos: ['Version'], hijos: [varios(abono)] }),
  ],
};

const datosDeEmision: Elemento = {
  nombre: 'dte:DatosEmision',
  atributos: ['ID'],
  hijos: [
    uno({ nombre: 'dte:DatosGenerales', atributos: ['CodigoMoneda', 'FechaHoraEmision', 'Tipo'] }),
    uno(emisor),
    uno({ nombre: 'dte:Receptor', atributos: ['IDReceptor', 'NombreReceptor'], opcionales: ['TipoEspecial'] }),
    opcional(grupo('dte:Frases', varios(frase))),
    uno(grupo('dte:Items', varios(item))),
    uno(totales),
    opcional(grupo('dte:Complementos', varios(complemento))),
  ],
};

const raiz = (nombre: string, contenedor: Elemento, atributosDeSat: readonly string[] = []): Elemento => ({
  nombre,
  atributos: ['Version'],
  hijos: [uno({ nombre: 'dte:SAT', atributos: atributosDeSat, hijos: [uno(contenedor)] })],
});

/** Lo agrega el certificador; el que escribimos no lo lleva. */
const certificacion = grupo(
  'dte:Certificacion',
  uno(texto('dte:NITCertificador')),
  uno(texto('dte:NombreCertificador')),
  uno({ nombre: 'dte:NumeroAutorizacion', atributos: ['Numero', 'Serie'], texto: true }),
  uno(texto('dte:FechaHoraCertificacion')),
);

export const DOCUMENTO = raiz(
  'dte:GTDocumento',
  { nombre: 'dte:DTE', atributos: ['ID'], hijos: [uno(datosDeEmision), opcional(certificacion)] },
  ['ClaseDocumento'],
);

/** La de la anulación no trae número de autorización. */
const certificacionDeAnulacion = grupo(
  'dte:Certificacion',
  ...['NITCertificador', 'NombreCertificador', 'FechaHoraCertificacion'].map((n) => uno(texto(`dte:${n}`))),
);

export const ANULACION = raiz('dte:GTAnulacionDocumento', {
  nombre: 'dte:AnulacionDTE',
  atributos: ['ID'],
  hijos: [
    uno({
      nombre: 'dte:DatosGenerales',
      atributos: [
        'ID',
        'NumeroDocumentoAAnular',
        'NITEmisor',
        'IDReceptor',
        'FechaEmisionDocumentoAnular',
        'FechaHoraAnulacion',
        'MotivoAnulacion',
      ],
    }),
    opcional(certificacionDeAnulacion),
  ],
});
