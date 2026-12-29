/** Lo común de las pruebas de anular la venta que certificó el certificador (FEL-C9). */
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import { dependenciasDelMotor } from '../modulos/facturacion-fel/composicion/motor.js';
import type { MotorDePrueba } from './facturacion-fel-motor.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';

export const SOLICITUDES = '/api/facturacion-fel/solicitudes';

/** Lo que dejó una prueba no lo vuelve a tomar el motor en la siguiente. */
export const darPorEntregadas = () =>
  comoPropietario(
    'update facturacion_fel.solicitudes set entregada_al_dueno_en = now() where entregada_al_dueno_en is null',
    [],
  );

/** El motor con el aviso de verdad al dueño de la solicitud. */
export async function trabajar(motor: MotorDePrueba): Promise<void> {
  const { dueno } = dependenciasDelMotor(dependenciasCompartidas(), () => undefined);
  await motor.vuelta({ dueno });
  await motor.vuelta({ dueno });
}

export async function comoQueda(ventaId: string) {
  const [fila] = await comoPropietario<Record<string, string | null>>(
    `select v.estado, v.cargo_id, c.estado_sat, c.medio_de_anulacion, d.estado as documento,
            (select t.estado from cuentas_por_cobrar.tramites_fel t where t.venta_id = v.id
              order by t.creado_en desc limit 1) as tramite
       from cuentas_por_cobrar.ventas v
       join cuentas_por_cobrar.certificaciones_fel c on c.id = v.certificacion_id
       join libro_de_ventas.documentos d on d.id = c.documento_de_libro_id
      where v.id = $1`,
    [ventaId],
  );
  return fila!;
}

export const anulaciones = (ventaId: string) =>
  comoPropietario<{ id: string; estado: string }>(
    `select id, estado from facturacion_fel.solicitudes
      where documento_dueno_id = $1 and operacion = 'anular' order by creado_en`,
    [ventaId],
  );
