/**
 * Textos de ayuda de las pantallas de Empresas (el botón «¿Cómo se usa?», los estados vacíos y los campos difíciles).
 * Tono: usted, verbo al inicio, frases cortas. Lo que describe la app se comprueba contra el código.
 */
import type { VacioDeLista } from '@/modulos/core/ayuda/vacio-de-lista';
import type { AyudaDePantalla } from '@/modulos/core/tipos';

const ANTES_DE_LOCALIDADES = [
  {
    texto: 'Cada localidad lleva un tipo (finca, planta, oficina…). Revise que exista el que necesita.',
    ruta: '/empresas/tipos-de-localidad',
    destino: 'Tipos de localidad',
    permiso: 'empresas.tipos-de-localidad.ver',
  },
];

export const AYUDA_EMPRESAS = {
  empresas: {
    para: 'Aquí están las empresas de su cuenta. Cada una lleva su propia contabilidad, bancos y documentos; los clientes y proveedores se comparten entre todas.',
    pasos: [
      'Abra su empresa (pulse su tarjeta), pulse Editar y complete el NIT.',
      'En esa misma ventana, en «Datos fiscales», complete el nombre o razón social y, en «Fecha de inicio y carga inicial», la fecha de inicio.',
      'Cree una empresa por cada NIT. Si su NIT tiene varias fincas, tiendas o establecimientos, no cree otra empresa: regístrelos como Localidades. Si tiene otra empresa (otro NIT), créela con «Nueva empresa» y luego elíjala en el menú.',
    ],
    preguntas: [
      {
        pregunta: '¿Por qué dice «Activa ahora» y «Desactivada»?',
        respuesta:
          '«Activa ahora» es la empresa con la que está trabajando. «Desactivada» es una empresa que ya no usa: no aparece en el menú, pero sus datos se conservan.',
      },
    ],
    terminos: ['empresa', 'empresa-activa', 'desactivar'],
  },
  ficha: {
    para: 'Datos con los que su empresa aparece en documentos y reportes.',
    pasos: [
      'Pulse Editar.',
      'Complete el NIT, el nombre o razón social y la fecha de inicio.',
      'Guarde. Los saldos con los que empieza se cargan en la carga inicial.',
    ],
    preguntas: [
      {
        pregunta: '¿Dónde escribo el régimen de IVA y el de ISR?',
        respuesta:
          'Al editar la empresa, en la sección «Datos fiscales del libro de compras», si su cuenta tiene activo ese módulo. Si no la ve, pida a soporte que lo active.',
      },
      {
        pregunta: '¿Cuándo está lista la empresa para registrar?',
        respuesta:
          'Cuando tiene su NIT, su nombre o razón social y su fecha de inicio y, si tiene Libro de compras, su régimen de IVA e ISR. Después de cargar los saldos iniciales se cierra la carga inicial.',
      },
    ],
    terminos: [
      'fecha-de-inicio',
      'carga-inicial',
      'balance-de-apertura',
      'nit',
      'tipo-de-persona',
      'regimen-de-iva',
      'regimen-de-isr',
      'agente-de-retencion',
      'contabilidad-completa',
    ],
  },
  localidades: {
    para: 'Los lugares donde opera su empresa: sucursales, fincas, bodegas, oficinas, tiendas. Otros módulos los usan para separar sus registros. Varias fincas o tiendas del mismo NIT son localidades de una misma empresa.',
    antes: ANTES_DE_LOCALIDADES,
    pasos: [
      'Pulse «Nueva localidad».',
      'Escriba el código interno y el nombre, y elija el tipo. Los demás campos son opcionales.',
      'Para que otra persona la vea, pulse «Accesos» y asígnesela, o dele el permiso de ver todas.',
    ],
    preguntas: [
      {
        pregunta: 'Una persona no ve la localidad. ¿Por qué?',
        respuesta:
          'Las localidades se asignan una por una. Asígnesela con «Accesos» o dele el permiso de ver todas las localidades.',
      },
    ],
    terminos: ['empresa', 'ver-todos'],
  },
  fichaDeLocalidad: {
    para: 'Los datos de la localidad y, si usted puede asignar accesos, las personas que la ven.',
    pasos: [
      'Pulse Editar para cambiar sus datos.',
      'Para dejar de usarla sin borrarla, quite la marca «Activo» al editarla.',
      'Para dar o quitar acceso, use «Accesos» en la lista de localidades.',
    ],
    terminos: ['ver-todos'],
  },
  formularioDeLocalidad: {
    para: 'Complete los datos de la localidad. Solo el código interno, el nombre y el tipo son obligatorios.',
    antes: ANTES_DE_LOCALIDADES,
    pasos: ['Escriba el código interno y el nombre.', 'Elija el tipo.', 'Pulse Guardar.'],
  },
  tiposDeLocalidad: {
    para: 'Las clases de lugar que usa su empresa (finca, planta, oficina…). Cada localidad se crea con uno de estos tipos.',
    pasos: [
      'Pulse «Nuevo tipo de localidad».',
      'Escriba el nombre del tipo.',
      'Pulse Guardar y úselo al crear localidades.',
    ],
  },
  departamentos: {
    para: 'Las áreas internas de la empresa (ventas, administración, producción…). Si un departamento trabaja en una sola localidad, asócielo a ella.',
    pasos: [
      'Pulse «Nuevo departamento».',
      'Escriba el código interno (letras, números y guiones, en mayúsculas) y el nombre.',
      'Si es de una sola localidad, elíjala. Pulse Guardar.',
    ],
  },
  inmuebles: {
    para: 'Los inmuebles de la empresa, sean terrenos, locales, bodegas u oficinas: inscritos en el Registro de la Propiedad (finca, folio y libro) o con derechos posesorios, sin inscribir.',
    pasos: [
      'Pulse «Nuevo inmueble».',
      'Escriba el nombre y elija la situación registral: inscrito en el Registro de la Propiedad (finca, folio y libro) o con derechos posesorios, sin inscribir. Llene los datos que pide cada caso.',
      'Guarde. En la ficha del inmueble puede registrar sus valores.',
    ],
  },
  fichaDeInmueble: {
    para: 'Los datos registrales del inmueble y sus valores.',
    pasos: [
      'Pulse Editar para corregir los datos.',
      'Agregue los valores del inmueble en su sección.',
      'Si ya no lo usa, pulse Inactivar: se conserva sin borrarse.',
    ],
  },
  formularioDeInmueble: {
    para: 'Registre el inmueble según su situación registral: inscrito en el Registro de la Propiedad (finca, folio y libro) o con derechos posesorios, sin inscribir.',
    pasos: [
      'Escriba el nombre.',
      'Elija la situación registral. Si es inscrito, llene Registro, número de finca, folio, libro y departamento del libro. Si es con derechos posesorios, llene el documento de derechos posesorios (por ejemplo, el número y la fecha de la escritura y el notario). Después elija la titularidad (propia, copropiedad o de un tercero). La superficie es opcional.',
      'Pulse Guardar.',
    ],
  },
  // generador: ayuda
} satisfies Record<string, AyudaDePantalla>;

export const VACIOS_EMPRESAS = {
  empresas: {
    titulo: 'Todavía no hay empresas',
    descripcion: 'Cree la primera. Recuerde: una empresa por cada NIT.',
    accion: 'Crear la primera',
  },
  localidades: {
    titulo: 'Todavía no hay localidades',
    descripcion: 'Si su empresa opera en un solo lugar, cree una con ese nombre.',
    accion: 'Crear la primera',
  },
  tiposDeLocalidad: {
    titulo: 'Todavía no hay tipos de localidad',
    descripcion: 'Cree el primero (finca, planta, oficina…) para poder crear localidades.',
    accion: 'Crear el primero',
  },
  departamentos: {
    titulo: 'Todavía no hay departamentos',
    descripcion: 'Cree el primero (ventas, administración, producción…).',
    accion: 'Crear el primero',
  },
  inmuebles: {
    titulo: 'Todavía no hay inmuebles',
    descripcion:
      'Cree el primero con los datos de su inscripción en el Registro de la Propiedad (finca, folio y libro) o, si no está inscrito, de su documento de derechos posesorios.',
    accion: 'Crear el primero',
  },
  // generador: vacios
} satisfies Record<string, VacioDeLista>;

/**
 * Lo que dice el paso informativo de la guía «Primeros pasos» cuando la empresa no tiene activo Libro de compras,
 * que es donde hoy se guardan el régimen de IVA e ISR (representante, 2026-12-21, P3). La guía lo muestra sin casilla.
 */
export const PASO_SIN_REGIMEN_FISCAL = {
  clave: 'empresas.sin-regimen-fiscal',
  texto:
    'Su régimen de IVA e ISR se registra en Libro de compras, que no está activo en su cuenta. Mientras no lo registre, Arrancar no conoce su régimen y algunos cálculos de IVA pueden no corresponder al suyo, cualquiera que sea, también si es del régimen general. Pida a soporte que active Libro de compras y regístrelo.',
} as const;

/** Ayuda ampliada de los campos de la empresa. */
export const CAMPOS_EMPRESAS = {
  nombreORazonSocial: {
    texto:
      'Nombre o razón social tal como aparece en su constancia del RTU. Si es persona individual, su nombre completo. El nombre comercial es el de su negocio o establecimiento y puede ser distinto.',
    donde: 'En su constancia del RTU, que se descarga en Agencia Virtual SAT.',
  },
  fechaDeInicio: {
    texto:
      'Es el día desde el que va a registrar todo en Arrancar. No es la fecha en que se fundó la empresa ni la de su inscripción en la SAT. Lo mejor es el 1 de enero, porque el año fiscal empieza ese día. Si no, el primer día de un trimestre (enero, abril, julio u octubre) o, como mínimo, el primer día de un mes, porque el IVA se declara por mes. Lo anterior entra como saldos iniciales al cierre del día anterior: bancos y caja, facturas que le deben y que usted debe (una por una), inventario, activos, impuestos pendientes y, si lo tiene, su crédito fiscal de IVA. Su contador los saca de su último balance. Elíjala antes de cargar saldos. Mientras la carga inicial esté abierta puede corregirla, salvo que algún saldo o movimiento ya registrado deje de cuadrar con la fecha nueva (por ejemplo, el saldo del estado de cuenta de un banco o un mes ya cerrado); Arrancar le dice cuál. Cuando cierra la carga, la fecha queda fija: para cambiarla hay que reabrir la carga, con permiso y escribiendo el motivo, que queda registrado. Cambiarla en Arrancar no cambia nada de lo que ya declaró a la SAT.',
  },
  cargaInicial: {
    texto:
      'Mientras está abierta puede cargar y corregir saldos iniciales. Ciérrela cuando haya cargado todos sus saldos y los haya revisado. Si lleva contabilidad, los saldos deben cuadrar con el balance general al día anterior a su fecha de inicio, firmado por su contador. Puede adjuntarlo, pero no es obligatorio.',
  },
  nit: 'Su NIT, tal como aparece en el RTU.',
  empresaActiva: 'Desactívela si ya no la usa: no aparece en el menú, pero sus datos se conservan.',
} as const;
