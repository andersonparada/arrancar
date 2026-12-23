/** Las órdenes de Activos fijos como las manda el módulo que le entrega activos, sin pasar por la API. */
import { randomUUID } from 'node:crypto';
import type { Operador } from '../../modulos/core/compartido/aplicacion/operador.js';
import { dependenciasCompartidas } from '../../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import '../../modulos/core/contratos/activos-fijos-origen.contratos.js';
import type { NombreDeOrden, OrdenesEntreModulos } from '../../modulos/core/contratos/mediador.contratos.js';
import { mediador } from '../../modulos/core/mediador/contexto.js';
import { comoPropietario } from './consultas-de-propietario.js';
import type { CuentaDePrueba } from './escenarios.js';

export async function operadorDe(de: CuentaDePrueba): Promise<Operador> {
  const [fila] = await comoPropietario<{ id: string }>('select id from core.usuarios where usuario = $1', [de.usuario]);
  return {
    ...{ usuarioId: fila!.id, cuentaId: de.cuentaId, empresaId: de.empresaId, esSuperacceso: false },
    recursosAlcanceTotal: ['empresas.localidades'],
  };
}

async function enviar<N extends NombreDeOrden>(de: CuentaDePrueba, orden: N, datos: OrdenesEntreModulos[N]['datos']) {
  const operador = await operadorDe(de);
  return dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, () => mediador.enviar(operador, orden, datos));
}

/** Entrega una plantación disponible el 10 de abril y devuelve cómo anularla. */
export async function recibirDeOrigen(cuenta: CuentaDePrueba, localidadId: string) {
  const origen = { modulo: 'cultivos', origenId: randomUUID() };
  const { activoId } = await enviar(cuenta, 'activos-fijos.recibir_activo_de_origen', {
    ...origen,
    claseIncisoFiscal: 'plantaciones',
    descripcion: 'Plantación de café',
    fechaDisponible: '2026-04-10',
    costoCentavos: 500_000,
    localidadId,
  });
  const anular = () => enviar(cuenta, 'activos-fijos.anular_activo_de_origen', { ...origen, motivo: 'Se capturó mal' });
  return { activoId, anular };
}
