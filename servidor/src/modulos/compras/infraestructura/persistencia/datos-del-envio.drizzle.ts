import { eq } from 'drizzle-orm';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import '../../../core/contratos/empresas.contratos.js';
import '../../../core/contratos/terceros.contratos.js';
import { bd } from '../../../core/base-datos/conexion.js';
import { ServidorDeCorreoDrizzle } from '../../../core/correo/infraestructura/persistencia/servidor-de-correo.drizzle.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { mediador } from '../../../core/mediador/contexto.js';
import { contactos } from '../../../terceros/infraestructura/persistencia/contactos.tablas.js';
import { proveedores } from '../../../terceros/infraestructura/persistencia/proveedores.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { EmpresaDelPapel, NumeroDeWhatsApp } from '../../aplicacion/dto/papel.dto.js';
import type { DatosDelEnvio } from '../../aplicacion/puertos/envio.js';
import type { CorreosRegistrados } from '../../dominio/destinatarios.js';

/** La empresa, el proveedor y sus contactos, en la transacción en curso. */
export class DatosDelEnvioDrizzle implements DatosDelEnvio {
  async empresa(operador: Operador): Promise<EmpresaDelPapel> {
    const datos = await mediador.enviar(operador, 'empresas.obtener_datos_de_empresa', {
      empresaId: operador.empresaId,
    });
    const [fila] = await transaccionEnCurso()
      .select({ correo: empresas.correo })
      .from(empresas)
      .where(eq(empresas.id, operador.empresaId));
    return { nombre: datos.razonSocial ?? datos.nombre, nit: datos.nit, correo: fila?.correo ?? null };
  }

  async whatsappDe(proveedorId: string): Promise<NumeroDeWhatsApp[]> {
    const db = transaccionEnCurso();
    const [principal] = await db
      .select({ terceroId: terceros.id, nombre: terceros.nombreMostrar, numero: terceros.whatsapp })
      .from(proveedores)
      .innerJoin(terceros, eq(terceros.id, proveedores.terceroId))
      .where(eq(proveedores.id, proveedorId));
    if (!principal) return [];
    const deContactos = await db
      .select({ nombre: contactos.nombre, numero: contactos.whatsapp })
      .from(contactos)
      .where(eq(contactos.terceroId, principal.terceroId))
      .orderBy(contactos.nombre);
    return [principal, ...deContactos].flatMap(({ nombre, numero }) => (numero ? [{ nombre, numero }] : []));
  }

  correosDe(operador: Operador, proveedorId: string): Promise<CorreosRegistrados> {
    return mediador.enviar(operador, 'terceros.obtener_correos_de_proveedor', { proveedorId });
  }

  async correoConfigurado(): Promise<boolean> {
    const servidor = await new ServidorDeCorreoDrizzle(bd).obtener();
    return !!servidor?.activo;
  }
}
