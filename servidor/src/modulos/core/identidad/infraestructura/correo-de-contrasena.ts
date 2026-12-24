import { eq } from 'drizzle-orm';
import { empresas } from '../../cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { BandejaDeSalida } from '../../correo/aplicacion/bandeja-de-salida.js';
import { CupoDeCorreosAgotado } from '../../correo/dominio/errores-de-la-bandeja.js';
import { MAXIMO_DE_DESTINATARIOS } from '../../correo/dominio/destinatarios-de-correo.js';
import type { MensajePorEncolar } from '../../correo/aplicacion/bandeja-de-salida.js';
import { TIPO_DE_AVISO_DE_CONTRASENA } from '../../correo/aplicacion/tipos-de-correo.js';
import { DireccionDeEnvio } from '../../correo/dominio/direccion-de-envio.js';
import type { Operador } from '../../compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../compartido/aplicacion/unidad-de-trabajo.js';
import { transaccionEnCurso } from '../../compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { valorDe } from '../../compartido/dominio/objeto-valor.js';
import type { AvisoDeContrasena, CorreoDeContrasena } from '../aplicacion/puertos/aviso-al-propietario.js';
import type { Usuario } from '../dominio/usuario.js';
import { PLANTILLAS } from './plantillas-de-contrasena.js';

/** La dirección de cada usuario que tenga una a la que se pueda enviar. */
function direccionesDe(usuarios: readonly Usuario[]) {
  return usuarios.flatMap((usuario) => {
    const { id, correo, nombres, apellidos } = usuario.instantanea();
    const direccion = valorDe(correo);
    if (!direccion || !DireccionDeEnvio.esUtilizable(direccion)) return [];
    const persona = { direccion, nombre: `${nombres} ${apellidos}`, origenId: id.valor };
    return [{ ...persona, clase: 'para' as const, origen: 'usuario' as const }];
  });
}

async function nombreDeLaEmpresa(empresaId: string): Promise<string> {
  const [fila] = await transaccionEnCurso()
    .select({ nombre: empresas.nombre })
    .from(empresas)
    .where(eq(empresas.id, empresaId));
  return fila!.nombre;
}

type DestinatarioDeUsuario = ReturnType<typeof direccionesDe>[number];

/** Un envío por dirección, con todos los usuarios que la usan, en tandas que la bandeja acepta. */
function enTandas(direcciones: readonly DestinatarioDeUsuario[]): DestinatarioDeUsuario[][][] {
  const porDireccion = new Map<string, DestinatarioDeUsuario[]>();
  for (const uno of direcciones) {
    const llave = uno.direccion.toLowerCase();
    porDireccion.set(llave, [...(porDireccion.get(llave) ?? []), uno]);
  }
  const todas = [...porDireccion.values()];
  const tandas = Math.ceil(todas.length / MAXIMO_DE_DESTINATARIOS);
  return Array.from({ length: tandas }, (_, i) =>
    todas.slice(i * MAXIMO_DE_DESTINATARIOS, (i + 1) * MAXIMO_DE_DESTINATARIOS),
  );
}

interface Dependencias {
  bandeja: Pick<BandejaDeSalida, 'encolar'>;
  unidadDeTrabajo: Pick<UnidadDeTrabajo, 'aislar'>;
  nombreDeLaEmpresa?: (empresaId: string) => Promise<string>;
}

type MensajeSinDestinatarios = Omit<MensajePorEncolar, 'destinatarios'>;

/**
 * El aviso por correo, el único medio que ya está fuera de la aplicación. Sale con la unidad de trabajo y soporte no
 * lo puede cancelar. A quien no tiene una dirección a la que se pueda enviar, o no le alcanza el cupo, no le llega:
 * queda dicho en la auditoría. El correo nunca impide cambiar una contraseña.
 */
export class CorreoDeContrasenaEnBandeja implements CorreoDeContrasena {
  constructor(private readonly dependencias: Dependencias) {}

  async enviar(operador: Operador, aviso: AvisoDeContrasena, usuarios: readonly Usuario[]): Promise<Set<string>> {
    const direcciones = direccionesDe(usuarios);
    const enviados = new Set<string>();
    if (direcciones.length === 0) return enviados;
    const mensaje = await this.mensajeDe(operador, aviso);
    for (const tanda of enTandas(direcciones)) {
      for (const uno of await this.encolarTanda(operador, mensaje, tanda)) enviados.add(uno.origenId);
    }
    return enviados;
  }

  /** Si la tanda no cabe en el cupo, va de una en una: el tope de un destinatario no calla a los demás. */
  private async encolarTanda(
    operador: Operador,
    mensaje: MensajeSinDestinatarios,
    tanda: DestinatarioDeUsuario[][],
  ): Promise<DestinatarioDeUsuario[]> {
    const destinatarios = tanda.map((usuarios) => usuarios[0]!);
    if (await this.encolar(operador, { ...mensaje, destinatarios })) return tanda.flat();
    if (tanda.length === 1) return [];
    const enviados: DestinatarioDeUsuario[] = [];
    for (const una of tanda) enviados.push(...(await this.encolarTanda(operador, mensaje, [una])));
    return enviados;
  }

  /** @returns si entró en la bandeja; en un punto de guardado, para que el rechazo no deshaga el cambio. */
  private async encolar(operador: Operador, mensaje: MensajePorEncolar): Promise<boolean> {
    const { bandeja, unidadDeTrabajo } = this.dependencias;
    try {
      await unidadDeTrabajo.aislar(() => bandeja.encolar(operador, mensaje));
      return true;
    } catch (error) {
      if (error instanceof CupoDeCorreosAgotado) return false;
      throw error;
    }
  }

  private async mensajeDe(operador: Operador, aviso: AvisoDeContrasena): Promise<MensajeSinDestinatarios> {
    const { id, nombreDeUsuario } = aviso.usuario.instantanea();
    const buscarNombre = this.dependencias.nombreDeLaEmpresa ?? nombreDeLaEmpresa;
    return {
      tipo: TIPO_DE_AVISO_DE_CONTRASENA,
      origen: { recurso: 'core.usuarios', registroId: id.valor },
      empresa: await buscarNombre(operador.empresaId),
      responderA: null,
      plantilla: {
        ...PLANTILLAS[aviso.suceso],
        marcadoresDelAsunto: [],
        marcadoresDelMensaje: ['usuario', 'motivo'],
        valores: { usuario: nombreDeUsuario.valor, motivo: aviso.suceso === 'fin_del_alta' ? '' : aviso.motivo },
      },
      adjunto: null,
    };
  }
}
