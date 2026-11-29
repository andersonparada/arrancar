import type {
  CuadroFiscalYContableDto,
  RegistroDeActivosDto,
  RevisionDeActivosDto,
} from '../aplicacion/dto/reportes.dto.js';
import type { DepreciacionDelPeriodoDto, MovimientosDelPeriodoDto } from '../aplicacion/dto/reportes-de-periodo.dto.js';
import { dinero, entero, fecha, siNo, texto, type ExcelDeReporte, type FilaPlana } from './columnas-de-reporte.js';

const registro: ExcelDeReporte<RegistroDeActivosDto> = {
  nombre: 'Registro de activos fijos',
  archivo: 'registro-de-activos-fijos',
  columnas: [
    ...[texto('codigo', 'Código'), texto('descripcion', 'Descripción'), texto('claseNombre', 'Clase')],
    ...[
      texto('estado', 'Estado'),
      fecha('fechaDeAdquisicion', 'Adquisición'),
      fecha('fechaDeInicioDeUso', 'Inicio de uso'),
    ],
    ...[texto('documentoDeOrigen', 'Documento de origen'), texto('proveedor', 'Proveedor')],
    ...[dinero('costo', 'Costo'), dinero('depreciacionAcumuladaContable', 'Depreciación acumulada contable')],
    ...[dinero('valorEnLibros', 'Valor en libros'), dinero('baseFiscal', 'Base fiscal')],
    ...[dinero('depreciacionAcumuladaFiscal', 'Depreciación acumulada fiscal')],
    ...[dinero('valorFiscalPorDepreciar', 'Valor fiscal por depreciar')],
    ...[
      texto('localidadNombre', 'Localidad'),
      texto('departamentoNombre', 'Departamento'),
      texto('responsable', 'Responsable'),
    ],
  ],
  filas: (datos) => [
    ...datos.filas,
    ...datos.totalesPorClase.map(({ clase, ...total }): FilaPlana => ({
      codigo: 'Total de la clase',
      descripcion: clase,
      ...total,
    })),
    { codigo: 'TOTAL', descripcion: `Al ${datos.corte.slice(0, 7)}`, ...datos.total },
  ],
};

const cuadro: ExcelDeReporte<CuadroFiscalYContableDto> = {
  nombre: 'Cuadro fiscal y contable',
  archivo: 'cuadro-fiscal-y-contable',
  columnas: [
    ...[texto('codigo', 'Código'), texto('descripcion', 'Descripción'), texto('claseNombre', 'Clase')],
    ...[dinero('valorEnLibros', 'Valor en libros'), dinero('valorFiscalPorDepreciar', 'Valor fiscal por depreciar')],
    ...[dinero('diferenciaTemporaria', 'Diferencia temporaria'), dinero('cifraDelIsr', 'Cifra del ISR')],
  ],
  filas: ({ filas, total, isr, corte }) => [
    ...filas,
    { codigo: 'TOTAL', descripcion: `Al ${corte.slice(0, 7)}`, ...total },
    ...(isr
      ? [
          { descripcion: 'Depreciación fiscal del año (deducible)', cifraDelIsr: isr.depreciacionFiscalDelAnio },
          {
            descripcion: 'De la cual: cuota fiscal de bienes ociosos (riesgo de no deducibilidad, art. 25)',
            cifraDelIsr: isr.cuotaFiscalDeBienesOciosos,
          },
          {
            descripcion: `Activo fijo neto contable al cierre de ${isr.cierreDelAnioAnterior.slice(0, 7)} (ISO)`,
            cifraDelIsr: isr.activoNetoContableDelAnioAnterior,
          },
        ]
      : []),
  ],
};

const depreciacion: ExcelDeReporte<DepreciacionDelPeriodoDto> = {
  nombre: 'Depreciación del período',
  archivo: 'depreciacion-del-periodo',
  columnas: [
    ...[texto('codigo', 'Código'), texto('descripcion', 'Descripción'), texto('claseNombre', 'Clase')],
    ...[
      fecha('periodo', 'Mes'),
      dinero('contable', 'Cuota contable'),
      dinero('fiscal', 'Cuota fiscal'),
      siNo('ocioso', 'Ocioso'),
    ],
  ],
  filas: (datos) => [
    ...datos.filas,
    ...datos.porClase.map(({ nombre, ...cuotas }): FilaPlana => ({
      descripcion: `Total de la clase ${nombre}`,
      ...cuotas,
    })),
    ...datos.porLocalidad.map(({ nombre, ...cuotas }): FilaPlana => ({
      descripcion: `Total de la localidad ${nombre}`,
      ...cuotas,
    })),
    ...datos.porDepartamento.map(({ nombre, ...cuotas }): FilaPlana => ({
      descripcion: `Total del departamento ${nombre}`,
      ...cuotas,
    })),
    { codigo: 'TOTAL', ...datos.total },
    { descripcion: 'Cuota fiscal de bienes ociosos', fiscal: datos.cuotaFiscalDeBienesOciosos },
  ],
};

const revision = (nombre: string, archivo: string): ExcelDeReporte<RevisionDeActivosDto> => ({
  nombre,
  archivo,
  columnas: [
    ...[texto('codigo', 'Código'), texto('descripcion', 'Descripción'), texto('claseNombre', 'Clase')],
    ...[fecha('fechaDeAdquisicion', 'Adquisición'), fecha('fechaDeInicioDeUso', 'Inicio de uso')],
    ...[dinero('costo', 'Costo'), dinero('valorEnLibros', 'Valor en libros'), entero('mesesDeAntiguedad', 'Meses')],
  ],
  filas: (datos) => datos.filas,
});

const movimientos: ExcelDeReporte<MovimientosDelPeriodoDto> = {
  nombre: 'Movimientos del período',
  archivo: 'movimientos-del-periodo',
  columnas: [
    ...[fecha('fecha', 'Fecha'), texto('tipo', 'Tipo'), texto('codigo', 'Código'), texto('descripcion', 'Descripción')],
    ...[texto('detalle', 'Detalle'), dinero('monto', 'Monto o costo'), dinero('costoFiscal', 'Costo fiscal')],
    ...[
      dinero('precio', 'Precio'),
      dinero('resultadoContable', 'Resultado contable'),
      dinero('resultadoFiscal', 'Resultado fiscal'),
    ],
  ],
  filas: (datos) => datos.filas,
};

export const excelDeLibros = {
  registro,
  cuadro,
  depreciacion,
  movimientos,
  totalmenteDepreciados: revision('Totalmente depreciados en uso', 'activos-totalmente-depreciados'),
  obras: revision('Obras en construcción', 'obras-en-construccion'),
};
