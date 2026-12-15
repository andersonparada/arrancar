import type { Operador } from '../../modulos/core/compartido/aplicacion/operador.js';
import { dependenciasCompartidas } from '../../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import '../../modulos/core/contratos/activos-fijos-origen.contratos.js';
import { mediador } from '../../modulos/core/mediador/contexto.js';
import { comoPropietario } from './consultas-de-propietario.js';
import type { EscenarioDeSiembras } from './escenario-de-ciclos.js';

async function operadorDelEscenario(e: EscenarioDeSiembras): Promise<Operador> {
  const [fila] = await comoPropietario<{ id: string }>('select id from core.usuarios where usuario = $1', [
    e.cuenta.usuario,
  ]);
  return { usuarioId: fila!.id, cuentaId: e.cuenta.cuentaId, empresaId: e.cuenta.empresaId, esSuperacceso: false };
}

/** Un activo entregado por otro módulo, ya disponible, con su costo en centavos. */
export async function recibirActivo(
  e: EscenarioDeSiembras,
  datos: { origenId: string; descripcion: string; costoCentavos: number },
): Promise<string> {
  const quien = { ...(await operadorDelEscenario(e)), recursosAlcanceTotal: ['empresas.localidades'] };
  const { activoId } = await dependenciasCompartidas().unidadDeTrabajo.ejecutar(quien, () =>
    mediador.enviar(quien, 'activos-fijos.recibir_activo_de_origen', {
      modulo: 'cultivos',
      ...datos,
      claseIncisoFiscal: 'plantaciones',
      localidadId: e.localidadId,
      fechaDisponible: '2026-09-10',
    }),
  );
  return activoId;
}
