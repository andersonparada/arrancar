import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AbrirInventario } from '../aplicacion/casos-uso/inventarios/abrir-inventario.js';
import { AnularInventario } from '../aplicacion/casos-uso/inventarios/anular-inventario.js';
import { CerrarInventario } from '../aplicacion/casos-uso/inventarios/cerrar-inventario.js';
import { ListarInventarios, ObtenerInventario } from '../aplicacion/casos-uso/inventarios/consultas-de-inventarios.js';
import { ContarActivo } from '../aplicacion/casos-uso/inventarios/contar-activo.js';
import { RegistrarSobrante } from '../aplicacion/casos-uso/inventarios/registrar-sobrante.js';
import { InventariosControlador } from '../http/inventarios.controlador.js';
import { rutasInventarios } from '../http/inventarios.rutas.js';
import { ConsultasInventariosDrizzle } from '../infraestructura/persistencia/consultas-inventarios.drizzle.js';
import { LectorDeActivosDelInventarioDrizzle } from '../infraestructura/persistencia/lector-de-activos-del-inventario.drizzle.js';
import { RepositorioInventariosDrizzle } from '../infraestructura/persistencia/repositorio-inventarios.drizzle.js';
import { UbicacionesEnEmpresas } from '../infraestructura/persistencia/ubicaciones-en-empresas.drizzle.js';

function dependenciasDeInventarios() {
  const compartidas = dependenciasCompartidas();
  return {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    auditoria: compartidas.auditoria,
    correlativos: compartidas.correlativos,
    reloj: compartidas.reloj,
    repositorio: new RepositorioInventariosDrizzle(),
    consultas: new ConsultasInventariosDrizzle(),
    activosDelInventario: new LectorDeActivosDelInventarioDrizzle(),
    ubicaciones: new UbicacionesEnEmpresas(),
  };
}

/** Raíz de composición del inventario físico. */
export function rutasDeInventarios() {
  const dependencias = dependenciasDeInventarios();
  return rutasInventarios(
    new InventariosControlador({
      abrir: new AbrirInventario(dependencias),
      contar: new ContarActivo(dependencias),
      registrarSobrante: new RegistrarSobrante(dependencias),
      cerrar: new CerrarInventario(dependencias),
      anular: new AnularInventario(dependencias),
      listar: new ListarInventarios(dependencias),
      obtener: new ObtenerInventario(dependencias),
    }),
  );
}

/** Las lecturas del inventario que usan las bajas y los traslados ligados a él. */
export function consultasDeInventarios() {
  return new ConsultasInventariosDrizzle();
}
