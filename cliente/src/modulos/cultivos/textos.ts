/** Nombres de las ventanas y del menú del módulo Cultivos. */

export const NOMBRE_CULTIVOS = 'Cultivos';

export const VENTANAS_CULTIVOS = {
  rubros: {
    titulo: 'Rubros',
    descripcion: 'Cómo se agrupan los costos de un ciclo.',
    nuevo: 'Nuevo rubro',
    editar: 'Editar rubro',
  },
  tiposDeLabor: {
    titulo: 'Tipos de labor',
    descripcion: 'Las labores del campo y el rubro al que carga cada una.',
    nuevo: 'Nuevo tipo de labor',
    editar: 'Editar tipo de labor',
  },
  destinos: {
    titulo: 'Destinos',
    descripcion: 'Para qué se produce: venta, semilla, consumo propio.',
    nuevo: 'Nuevo destino',
    editar: 'Editar destino',
  },
  jornaleros: {
    titulo: 'Jornaleros',
    descripcion: 'Quienes trabajan en el campo y su afiliación al IGSS.',
    nuevo: 'Nuevo jornalero',
    editar: 'Editar jornalero',
  },
  cultivos: {
    titulo: 'Cultivos',
    descripcion: 'Lo que siembra: sus tiempos, variedades y productos.',
    nuevo: 'Nuevo cultivo',
    editar: 'Editar cultivo',
  },
  datosDeInsumos: {
    titulo: 'Datos de insumos',
    descripcion: 'Días de carencia y de reingreso, registro y dosis de sus agroquímicos.',
    nuevo: 'Nuevo insumo',
    editar: 'Editar datos del insumo',
  },
  plantaciones: {
    titulo: 'Plantaciones',
    descripcion: 'Las siembras de plantas que duran años: café, aguacate. Cada una abre su ciclo de formación.',
    nuevo: 'Nueva plantación',
    editar: 'Editar plantación',
  },
  ciclos: {
    titulo: 'Ciclos',
    descripcion: 'Cada siembra con sus parcelas, sus fechas y su presupuesto.',
    nuevo: 'Nuevo ciclo',
    editar: 'Editar ciclo',
  },
  campo: {
    titulo: 'Campo',
    descripcion: 'Registre lo que se hizo hoy en el campo, rápido y desde el celular.',
  },
  /** La pantalla es de Planilla; aquí solo se ofrece la entrada. */
  diaDeCuadrilla: {
    titulo: 'El día de la cuadrilla',
  },
  registrarLabor: {
    titulo: 'Registrar labor',
    descripcion: 'Qué se hizo, en qué ciclo y cuántos jornales.',
  },
  labores: {
    titulo: 'Labores',
    descripcion: 'Las labores del campo con sus jornales. Para corregir una, anúlela y regístrela de nuevo.',
  },
  aplicarInsumos: {
    titulo: 'Aplicar insumos',
    descripcion: 'Los insumos que salen de la bodega para el ciclo: cuánto, en qué área y hasta cuándo no se cosecha.',
  },
  aplicaciones: {
    titulo: 'Aplicaciones',
    descripcion: 'Los insumos aplicados, con su carencia. Para corregir una, anúlela y regístrela de nuevo.',
  },
  registrarCosecha: {
    titulo: 'Registrar cosecha',
    descripcion: 'Lo que se cosechó, cómo se midió y a qué bodega entra.',
  },
  cosechas: {
    titulo: 'Cosechas',
    descripcion: 'Lo cosechado, con su costo provisional. Para corregir una, anúlela y regístrela de nuevo.',
  },
  registrarPerdida: {
    titulo: 'Registrar pérdida',
    descripcion: 'Lo que se perdió del cultivo en pie: la causa, las parcelas y cuánto.',
  },
  perdidas: {
    titulo: 'Pérdidas',
    descripcion: 'Lo perdido del cultivo en pie. Para corregir una, anúlela y regístrela de nuevo.',
  },
  asignarCostos: {
    titulo: 'Asignar costos',
    descripcion:
      'Las compras y los pagos que todavía no son costo de un cultivo. Elija a qué ciclo, o a la bolsa común, se cargan.',
  },
  rentaEnEspecie: {
    titulo: 'Renta que se paga con cosecha',
    descripcion:
      'La tierra que se paga en quintales o con un porcentaje de lo cosechado. La renta se anota como costo del cultivo, al precio de venta de ese momento.',
  },
  asignaciones: {
    titulo: 'Asignaciones',
    descripcion: 'Los costos ya cargados a ciclos o a la bolsa común. Para corregir una, anúlela y asígnela de nuevo.',
  },
  repartos: {
    titulo: 'Repartos',
    descripcion:
      'Los costos comunes de la finca, repartidos cada mes entre los ciclos. Para corregir uno, anúlelo y repártalo de nuevo.',
  },
  cargosDeDepreciacion: {
    titulo: 'Depreciación',
    descripcion:
      'La depreciación de la plantación, el tractor o la bomba, cargada cada mes a su campaña, a un ciclo o a la bolsa común. Para corregir un cargo, anúlelo y cárguelo de nuevo.',
  },
  reportes: {
    titulo: 'Reportes de cultivos',
    descripcion: 'Costos, rentabilidad, producción y lo que hay que revisar. Se imprimen y se llevan a Excel.',
  },
  // generador: ventanas
} as const;
