import { AbrirInventario } from '../aplicacion/casos-uso/inventarios/abrir-inventario.js';
import { AnularInventario } from '../aplicacion/casos-uso/inventarios/anular-inventario.js';
import { CerrarInventario } from '../aplicacion/casos-uso/inventarios/cerrar-inventario.js';
import { ObtenerInventario } from '../aplicacion/casos-uso/inventarios/consultas-de-inventarios.js';
import { ContarActivo } from '../aplicacion/casos-uso/inventarios/contar-activo.js';
import { RegistrarSobrante } from '../aplicacion/casos-uso/inventarios/registrar-sobrante.js';
import type { SolicitudDeConteo, SolicitudDeInventario } from '../aplicacion/dto/inventario.dto.js';
import { InventariosEnMemoria } from './dobles-de-inventarios.js';
import { armarUso, LOCALIDAD_NORTE, LOCALIDAD_SUR, operador } from './escenario-de-uso.soporte.js';

export { LOCALIDAD_NORTE, LOCALIDAD_SUR, operador };

/** El inventario físico con todo en memoria; los activos se crean ya ubicados en una localidad. */
export function armarInventarios() {
  const base = armarUso();
  const inventarios = new InventariosEnMemoria(base.activos);
  const dependencias = {
    unidadDeTrabajo: base.dependencias.unidadDeTrabajo,
    auditoria: base.auditoria,
    correlativos: base.dependencias.correlativos,
    reloj: base.reloj,
    repositorio: inventarios,
    consultas: inventarios,
    activosDelInventario: inventarios,
    ubicaciones: base.ubicaciones,
  };
  const abrir = new AbrirInventario(dependencias);
  const contar = new ContarActivo(dependencias);
  const sobrante = new RegistrarSobrante(dependencias);
  const cerrar = new CerrarInventario(dependencias);
  const anular = new AnularInventario(dependencias);
  const obtener = new ObtenerInventario(dependencias);

  /** Un activo de la clase de maquinaria en la localidad, con la cantidad dada. */
  const activoEn = async (localidadId: string | null, cantidad = 1) => {
    const clase = await base.claseDe('maquinaria_y_vehiculos', '20.00');
    const activo = await base.activoConCosto(clase, '1000.00', { cantidad });
    activo.moverA({ localidadId, departamentoId: null, responsable: null, enBodega: false });
    return activo;
  };

  const solicitud = (cambios: Partial<SolicitudDeInventario> = {}): SolicitudDeInventario => ({
    localidadId: LOCALIDAD_NORTE,
    participantes: 'Marta López y Pedro Gómez',
    ...cambios,
  });

  return {
    ...base,
    inventarios,
    activoEn,
    solicitud,
    abrir: (cambios: Partial<SolicitudDeInventario> = {}) => abrir.ejecutar(operador, solicitud(cambios)),
    contar: (pedido: SolicitudDeConteo) => contar.ejecutar(operador, pedido),
    registrarSobrante: (inventarioId: string, descripcion: string) =>
      sobrante.ejecutar(operador, { inventarioId, descripcion }),
    cerrar: (inventarioId: string, confirmarPendientes = true) =>
      cerrar.ejecutar(operador, { inventarioId, confirmarPendientes }),
    anular: (inventarioId: string, motivo = 'Se abrió por error') =>
      anular.ejecutar(operador, { inventarioId, motivo }),
    obtener: (id: string) => obtener.ejecutar(operador, id),
  };
}

export type EscenarioDeInventarios = ReturnType<typeof armarInventarios>;
