import { asc, eq, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { SaldoInicialDto } from '../../aplicacion/dto/saldo-inicial.dto.js';
import type {
  ConflictosConLaFechaDeInicio,
  ConsultasSaldosIniciales,
} from '../../aplicacion/puertos/consultas-saldos-iniciales.js';
import { activos } from './activos.tablas.js';
import { clases } from './clases.tablas.js';
import { conflictosConLaFechaDeInicio } from './conflictos-con-la-fecha-de-inicio.js';
import { nombresDeUbicaciones } from './nombres-de-ubicaciones.js';
import { saldosIniciales } from './saldos-iniciales.tablas.js';
import { UbicacionesEnEmpresas } from './ubicaciones-en-empresas.drizzle.js';

const padre = alias(activos, 'padre');

const columnas = {
  activoId: activos.id,
  codigo: activos.codigo,
  descripcion: activos.descripcion,
  claseId: activos.claseId,
  claseNombre: clases.nombre,
  incisoFiscal: clases.incisoFiscal,
  activoPadreId: activos.activoPadreId,
  activoPadreCodigo: padre.codigo,
  estado: activos.estado,
  fechaDeCorte: saldosIniciales.fechaDeCorte,
  fechaDeAdquisicion: activos.fechaDeAdquisicion,
  fechaDeInicioDeUso: activos.fechaDeInicioDeUso,
  cantidad: activos.cantidad,
  costo: saldosIniciales.costo,
  depreciacionAcumuladaContable: saldosIniciales.depreciacionAcumuladaContable,
  costoFiscal: saldosIniciales.costoFiscal,
  baseFiscal: saldosIniciales.baseFiscal,
  depreciacionAcumuladaFiscal: saldosIniciales.depreciacionAcumuladaFiscal,
  porcentajeFiscal: activos.porcentajeFiscal,
  vidaUtilRestanteMeses: saldosIniciales.vidaUtilRestanteMeses,
  valorResidual: activos.valorResidual,
  valorComoGanadoComun: activos.valorComoGanadoComun,
  valorDeMatricula: activos.valorDeMatricula,
  valorCatastral: activos.valorCatastral,
  valoresDelInmuebleCompleto: activos.valoresDelInmuebleCompleto,
  marca: activos.marca,
  modelo: activos.modelo,
  numeroDeSerie: activos.numeroDeSerie,
  placa: activos.placa,
  enBodega: activos.enBodega,
  localidadId: activos.localidadId,
  departamentoId: activos.departamentoId,
  responsable: activos.responsable,
  observaciones: activos.observaciones,
};
type Fila = Awaited<ReturnType<ConsultasSaldosInicialesDrizzle['filas']>>[number];

/** Lecturas de los saldos iniciales; los nombres de la ubicación salen de las funciones de Empresas (AF-P22 b). */
export class ConsultasSaldosInicialesDrizzle implements ConsultasSaldosIniciales {
  private readonly ubicaciones = new UbicacionesEnEmpresas();

  async listar(): Promise<SaldoInicialDto[]> {
    return this.conNombres(await this.filas(undefined));
  }

  async obtener(activoId: string): Promise<SaldoInicialDto> {
    const [saldo] = await this.conNombres(await this.filas(eq(activos.id, activoId)));
    if (!saldo) throw new RecursoNoEncontrado('El saldo inicial');
    return saldo;
  }

  conflictosConLaFechaDeInicio(fechaDeInicio: string): Promise<ConflictosConLaFechaDeInicio> {
    return conflictosConLaFechaDeInicio(fechaDeInicio);
  }

  async filas(donde: SQL | undefined) {
    return transaccionEnCurso()
      .select(columnas)
      .from(activos)
      .innerJoin(saldosIniciales, eq(saldosIniciales.activoId, activos.id))
      .innerJoin(clases, eq(clases.id, activos.claseId))
      .leftJoin(padre, eq(padre.id, activos.activoPadreId))
      .where(donde)
      .orderBy(asc(activos.codigo));
  }

  private async conNombres(filas: Fila[]): Promise<SaldoInicialDto[]> {
    const nombres = await nombresDeUbicaciones(this.ubicaciones, filas);
    return filas.map(({ estado, ...fila }) => ({
      ...fila,
      enConstruccion: estado === 'en_construccion',
      valorEnLibros: deCentavos(aCentavos(fila.costo) - aCentavos(fila.depreciacionAcumuladaContable)),
      localidadNombre: nombres.localidad(fila.localidadId),
      departamentoNombre: nombres.departamento(fila.departamentoId),
    }));
  }
}
