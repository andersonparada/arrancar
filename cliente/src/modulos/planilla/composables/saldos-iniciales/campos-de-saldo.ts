import type { DatosDeSaldoInicial } from '../../servicios/saldos-iniciales.api';

export type CampoDeSaldo = keyof DatosDeSaldoInicial;

export interface DefinicionDeCampo {
  clave: CampoDeSaldo;
  etiqueta: string;
  ayuda?: string;
  /** Es una cantidad de días, no dinero. */
  esDias?: boolean;
  /** Vacío y cero dicen cosas distintas: vacío es «sin revisar» y cero, «no hubo». */
  conservaCero?: boolean;
  /** Días de calendario completos: no admite decimales. */
  diasCompletos?: boolean;
}

export interface GrupoDeCampos {
  titulo: string;
  descripcion: string;
  campos: DefinicionDeCampo[];
}

/** Los montos de un saldo inicial, agrupados como los piensa quien los captura. */
export const GRUPOS_DE_CAMPOS: GrupoDeCampos[] = [
  {
    titulo: 'Para aguinaldo y Bono 14',
    descripcion: 'Lo que la persona ya había ganado antes del corte y lo que se le debe de los períodos anteriores.',
    campos: [
      {
        clave: 'ordinarioDesdeDic',
        etiqueta: 'Ordinario desde el 1 de diciembre',
        ayuda: 'Para el aguinaldo. Si cobra comisión, incluya las comisiones y su día de descanso.',
      },
      {
        clave: 'ordinarioDesdeJul',
        etiqueta: 'Ordinario desde el 1 de julio',
        ayuda: 'Para el Bono 14. Si cobra comisión, incluya las comisiones y su día de descanso.',
      },
      {
        clave: 'diasSuspendidosDesdeDic',
        etiqueta: 'Días suspendidos desde el 1 de diciembre',
        ayuda:
          'Suspensión por el IGSS o sin su cobertura, hasta el corte. Son días de calendario, con descansos y asuetos. Si no hubo, escriba 0; vacío es que nadie lo revisó.',
        esDias: true,
        diasCompletos: true,
        conservaCero: true,
      },
      {
        clave: 'diasSuspendidosDesdeJul',
        etiqueta: 'Días suspendidos desde el 1 de julio',
        ayuda:
          'Suspensión por el IGSS o sin su cobertura, hasta el corte. Son días de calendario, con descansos y asuetos. Si no hubo, escriba 0; vacío es que nadie lo revisó.',
        esDias: true,
        diasCompletos: true,
        conservaCero: true,
      },
      { clave: 'promedioUltimos6Meses', etiqueta: 'Promedio de los últimos 6 meses' },
      { clave: 'aguinaldoPagadoDelPeriodo', etiqueta: 'Aguinaldo ya pagado del período' },
      { clave: 'bono14PagadoDelPeriodo', etiqueta: 'Bono 14 ya pagado del período' },
      {
        clave: 'aguinaldoPendientePeriodoAnterior',
        etiqueta: 'Aguinaldo pendiente del período anterior',
        ayuda:
          'Lo que se debía en la fecha del corte del período que ya cerró. Si en diciembre pagó solo la mitad, la otra mitad va aquí. Con Q0 se confirma que se pagó en su totalidad.',
      },
      {
        clave: 'bono14PendientePeriodoAnterior',
        etiqueta: 'Bono 14 pendiente del período anterior',
        ayuda:
          'Lo que se debía en la fecha del corte del período que ya cerró. Con Q0 se confirma que se pagó en su totalidad.',
      },
    ],
  },
  {
    titulo: 'Vacaciones',
    descripcion:
      'Los días de años anteriores que la persona aún no gozó, los que ya adelantó del año en curso y su promedio diario.',
    campos: [
      {
        clave: 'diasDeVacacionesPendientes',
        etiqueta: 'Días de vacaciones pendientes',
        ayuda: 'Solo de años de servicio ya cumplidos.',
        esDias: true,
      },
      {
        clave: 'diasGozadosACuenta',
        etiqueta: 'Días ya gozados por adelantado, hasta el corte',
        ayuda:
          'Del año de servicio que aún no cumple. No los reste de los pendientes. Ejemplo: cumple año en marzo, no se le debe nada y en diciembre salió 5 días: aquí 5 y en pendientes 0.',
        esDias: true,
      },
      {
        clave: 'promedioDiarioDeVacaciones',
        etiqueta: 'Promedio diario de vacaciones',
        ayuda: 'Si cobra comisión, el promedio debe incluir las comisiones y su día de descanso.',
      },
    ],
  },
  {
    titulo: 'Provisiones al corte',
    descripcion: 'Lo que la empresa ya tenía reservado para cada prestación.',
    campos: [
      {
        clave: 'provisionAguinaldo',
        etiqueta: 'Provisión de aguinaldo',
        ayuda:
          'Lo devengado desde el 1-12 hasta el corte, sin lo pendiente del período anterior (ese va en su propio campo).',
      },
      {
        clave: 'provisionBono14',
        etiqueta: 'Provisión de Bono 14',
        ayuda:
          'Lo devengado desde el 1-7 hasta el corte, sin lo pendiente del período anterior (ese va en su propio campo).',
      },
      { clave: 'provisionVacaciones', etiqueta: 'Provisión de vacaciones' },
      { clave: 'provisionIndemnizacion', etiqueta: 'Provisión de indemnización' },
    ],
  },
  {
    titulo: 'ISR del año',
    descripcion: 'Lo que ya se le retuvo a la persona en el año del corte.',
    campos: [{ clave: 'isrRetenidoEnElAnio', etiqueta: 'ISR retenido en el año' }],
  },
];

export const TODOS_LOS_CAMPOS: DefinicionDeCampo[] = GRUPOS_DE_CAMPOS.flatMap((grupo) => grupo.campos);
