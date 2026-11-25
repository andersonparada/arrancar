import { randomUUID } from 'node:crypto';
import { ReglaDeNegocioInfringida } from '../../../../core/compartido/dominio/errores.js';
import {
  AuditoriaEnMemoria,
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import {
  AvisosDeParcelaEnMemoria,
  ConfiguracionDeParcelasFija,
  LigasEnMemoria,
  MedicionesEnMemoria,
  ParcelasEnMemoria,
} from '../../../pruebas/dobles-de-parcelas.js';
import { usosYEventosEnMemoria } from '../../../pruebas/dobles-de-usos.js';
import type { SolicitudDeParcela } from '../../dto/parcela.dto.js';
import type { SolicitudDeUso } from '../../dto/uso.dto.js';
import { CrearParcela } from '../parcelas/crear-parcela.js';
import { EliminarParcela } from '../parcelas/eliminar-parcela.js';
import { InactivarParcela } from '../parcelas/inactivar-parcela.js';
import { ObtenerParcelaEnFecha } from '../parcelas/obtener-parcela-en-fecha.js';
import { AbrirUso } from './abrir-uso.js';
import { CerrarUso } from './cerrar-uso.js';
import { EliminarUso } from './eliminar-uso.js';

export const operador = operadorDePrueba();

export const uso = (cambios: Partial<SolicitudDeUso> = {}): SolicitudDeUso => ({
  uso: 'pastoreo',
  detalle: null,
  desde: '2026-01-01',
  hasta: null,
  licenciaInab: null,
  observaciones: null,
  ...cambios,
});

const nuevaParcela = (): SolicitudDeParcela => ({
  localidadId: randomUUID(),
  parcelaMadreId: null,
  tipoId: randomUUID(),
  codigo: 'P1',
  nombre: 'Potrero 1',
  formaDeTenencia: 'propia',
  latitud: null,
  longitud: null,
  colindanciaNorte: null,
  colindanciaSur: null,
  colindanciaOriente: null,
  colindanciaPoniente: null,
  observaciones: null,
  inmuebles: [],
  medicion: null,
});

/** Lo que lanzaría Cultivos si hay un ciclo abierto. */
export class CicloAbierto extends ReglaDeNegocioInfringida {
  readonly codigo = 'ciclo_abierto';
}

/** Los casos de uso de los usos con todo en memoria y una parcela ya creada. */
export async function armarCasosDeUsos() {
  const parcelas = new ParcelasEnMemoria();
  const mediciones = new MedicionesEnMemoria();
  const auditoria = new AuditoriaEnMemoria();
  const avisos = new AvisosDeParcelaEnMemoria();
  const memoria = usosYEventosEnMemoria();
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: parcelas,
    consultas: parcelas,
    ligas: new LigasEnMemoria(),
    mediciones,
    consultasDeMediciones: mediciones,
    ...memoria,
    configuracion: new ConfiguracionDeParcelasFija(),
    avisos,
    reloj: new RelojFijo('2026-11-23'),
    auditoria,
  };
  const casos = {
    crear: new CrearParcela(dependencias),
    abrir: new AbrirUso(dependencias),
    cerrar: new CerrarUso(dependencias),
    eliminar: new EliminarUso(dependencias),
    inactivar: new InactivarParcela(dependencias),
    eliminarParcela: new EliminarParcela(dependencias),
    enFecha: new ObtenerParcelaEnFecha(dependencias),
  };
  const parcelaId = (await casos.crear.ejecutar(operador, nuevaParcela())).id;
  return { casos, auditoria, avisos, eventos: memoria.publicadorDeEventos, usos: memoria.usos, parcelaId };
}
