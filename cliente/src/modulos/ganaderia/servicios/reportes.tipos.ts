import type { Especie } from '../composables/especies';
import type { FichaDeAnimal, Propiedad } from './animales.api';
import type { AnimalEnRetiro, Aplicacion } from './aplicaciones.api';
import type { Baja, FichaDeBaja } from './bajas.api';
import type { Compra, LineaDeCompra } from './compras.api';
import type { DocumentoDeRespaldo } from './documentos-de-respaldo.api';
import type { LoteConAvance } from './lotes.api';
import type { Pesaje } from './pesajes.api';
import type { Diagnostico, Lactancia, Parto, Servicio } from './reproduccion.api';
import type { ConAlcance } from './reportes-de-cabezas.tipos';
import type { Venta } from './ventas.api';

export type * from './reportes-de-cabezas.tipos';

export interface AnimalAjeno {
  animalId: string;
  arete: string | null;
  entrada: string;
  salida: string | null;
  cabezasDia: number;
  criasAlPie: number;
}

export interface FilaDeGanadoAjeno {
  localidadId: string;
  localidadNombre: string;
  propietario: string | null;
  propiedad: Propiedad;
  porcentajePropio: string | null;
  cabezas: number;
  cabezasDia: number;
  cabezasMes: number;
  criasAlPie: number;
  porCategoria: Array<{ categoria: string; cabezasDia: number }>;
  animales: AnimalAjeno[];
}

export interface GanadoAjeno extends ConAlcance {
  desde: string;
  hasta: string;
  dias: number;
  filas: FilaDeGanadoAjeno[];
  totalDeCabezasDia: number;
  totalDeCabezasMes: number;
  totalDeCriasAlPie: number;
}

export interface GananciaDelAnimal {
  animalId: string;
  arete: string | null;
  categoria: string;
  /** Nulo si el animal no estaba en un lote el día del pesaje: la pantalla dice «sin lote». */
  loteNombre: string | null;
  localidadNombre: string;
  pesajes: number;
  fechaInicial: string;
  pesoInicialKg: number;
  fechaFinal: string;
  pesoFinalKg: number;
  dias: number;
  gananciaDiariaKg: number | null;
}

export interface GananciaDePeso extends ConAlcance {
  desde: string;
  hasta: string;
  animales: GananciaDelAnimal[];
  lotes: LoteConAvance[];
}

export interface IndicadoresDeUnaEspecie {
  especie: Especie;
  vientres: number;
  vientresPromedio: number;
  partosConCriaViva: number;
  abortos: number;
  rotuloDeNatalidad: string;
  natalidadPorcentaje: number | null;
  intervaloEntrePartosDias: number | null;
  hembrasConIntervalo: number;
  intervalosAtipicos: number;
  diasAbiertos: number | null;
  hembrasConDiasAbiertos: number;
  diasAbiertosAtipicos: number;
  vacasVaciasEnAlerta: number;
  serviciosPorConcepcion: number | null;
  hembrasConServiciosPorConcepcion: number;
  edadAlPrimerPartoMeses: number | null;
  hembrasConEdadAlPrimerParto: number;
}

export interface IndicadoresReproductivos extends ConAlcance {
  desde: string;
  hasta: string;
  notaDeNatalidad: string | null;
  hembrasTrasladadas: number;
  topes: { diasMaximosDeIntervalo: number; diasMaximosAbiertos: number; diasDeAlerta: number };
  porEspecie: IndicadoresDeUnaEspecie[];
}

export interface FilaDeGuia {
  origen: 'compra' | 'venta' | 'traslado';
  referenciaId: string;
  numero: string;
  fecha: string;
  cabezas: number;
  guiaDeMovilizacion: string | null;
  fechaDeLaGuia: string | null;
  tieneGuia: boolean;
}

export interface GuiasDeMovilizacion extends ConAlcance {
  desde: string;
  hasta: string;
  filas: FilaDeGuia[];
  sinGuia: number;
}

export interface ComprasYVentas extends ConAlcance {
  desde: string;
  hasta: string;
  compras: Compra[];
  ventas: Venta[];
  comprasSinDocumentoFiscal: number;
  ventasSinDocumentoFiscal: number;
}

export interface BajaDelReporte extends Baja {
  posibleIvaPorFaltante: boolean;
}

export interface BajasConSoporte extends ConAlcance {
  desde: string;
  hasta: string;
  bajas: BajaDelReporte[];
  sinSoporteSuficiente: number;
}

export interface RetirosVigentes extends ConAlcance {
  fecha: string;
  animales: AnimalEnRetiro[];
}

export interface FilaDelBalance {
  mes: string;
  localidadId: string;
  localidadNombre: string;
  especie: Especie;
  producida: string;
  entregada: string;
  aTerneros: string;
  consumoInterno: string;
  descartada: string;
  merma: string;
  mermaPorcentaje: number;
}

export interface BalanceDeLeche {
  resumen: FilaDelBalance[];
  entregasPorComprador: Array<{ periodo: string; compradorId: string | null; comprador: string; litros: string }>;
  controlContraTanque: Array<{
    fecha: string;
    localidadId: string;
    localidadNombre: string;
    especie: Especie;
    litrosControlados: string;
    litrosDelTanque: string;
    diferencia: string;
  }>;
}

export type SeccionDelKardex = 'pesajes' | 'sanidad' | 'reproduccion' | 'bajas' | 'compra';

export interface KardexDelAnimal {
  ficha: FichaDeAnimal;
  compra: { compra: Compra; lineas: LineaDeCompra[]; documentos: DocumentoDeRespaldo[] } | null;
  pesajes: Pesaje[];
  sanidad: Aplicacion[];
  reproduccion: { servicios: Servicio[]; diagnosticos: Diagnostico[]; partos: Parto[]; lactancias: Lactancia[] };
  bajas: FichaDeBaja[];
  /** Secciones vacías porque al operador le falta el permiso de ver ese recurso. */
  seccionesSinPermiso: SeccionDelKardex[];
}
