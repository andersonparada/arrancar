import { describe, expect, it } from 'vitest';
import { operadorDePrueba, UnidadDeTrabajoEnMemoria } from '../../compartido/pruebas/dobles-compartidos.js';
import { Correo } from '../../compartido/dominio/objetos-valor/correo.js';
import type { MensajePorEncolar } from '../../correo/aplicacion/bandeja-de-salida.js';
import { CupoDeCorreosAgotado } from '../../correo/dominio/errores-de-la-bandeja.js';
import { NombreDeUsuario } from '../dominio/nombre-de-usuario.js';
import { Usuario } from '../dominio/usuario.js';
import { CorreoDeContrasenaEnBandeja } from './correo-de-contrasena.js';

const persona = (usuario: string, direccion = `${usuario}@ejemplo.com`) =>
  Usuario.registrar({
    nombreDeUsuario: NombreDeUsuario.crear(usuario),
    nombres: 'Persona',
    apellidos: usuario,
    correo: Correo.crear(direccion),
    hashContrasena: 'x',
  });

const veintitres = Array.from({ length: 23 }, (_, i) => persona(`persona${'abcdefghijklmnopqrstuvw'[i]}`));

/** La bandeja rechaza por cupo el envío que incluya alguna de las direcciones agotadas. */
function correo(agotadas: (direccion: string) => boolean = () => false) {
  const enviados: string[][] = [];
  const caso = new CorreoDeContrasenaEnBandeja({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    nombreDeLaEmpresa: async () => 'Una empresa',
    bandeja: {
      encolar: async (_operador, mensaje: MensajePorEncolar) => {
        const direcciones = mensaje.destinatarios.map((uno) => uno.direccion);
        if (direcciones.some(agotadas)) throw new CupoDeCorreosAgotado('destinatario');
        enviados.push(direcciones);
        return { id: 'c', estado: 'pendiente', asunto: '', destinatarios: [] };
      },
    },
  });
  const enviar = (usuarios: Usuario[]) =>
    caso.enviar(operadorDePrueba(), { suceso: 'fin_del_alta', usuario: usuarios[0]! }, usuarios);
  return { enviar, enviados };
}

describe('el correo de un cambio de contraseña', () => {
  it('con más de diez destinatarios sale en tandas y llega a todos', async () => {
    const { enviar, enviados } = correo();

    expect((await enviar(veintitres)).size).toBe(23);
    expect(enviados.map((tanda) => tanda.length)).toEqual([10, 10, 3]);
  });

  it('una dirección compartida va una sola vez y cuenta para los dos', async () => {
    const { enviar, enviados } = correo();

    const enviadosA = await enviar([persona('una', 'misma@ejemplo.com'), persona('otra', 'misma@ejemplo.com')]);

    expect(enviados).toEqual([['misma@ejemplo.com']]);
    expect(enviadosA.size).toBe(2);
  });

  it('el cupo agotado de un destinatario no calla a los demás ni falla', async () => {
    const agotado = veintitres[3]!;
    const { enviar } = correo((direccion) => direccion === agotado.instantanea().correo!.valor);

    const enviadosA = await enviar(veintitres);

    expect(enviadosA.size).toBe(22);
    expect(enviadosA.has(agotado.id.valor)).toBe(false);
  });

  it('con el cupo de la cuenta agotado no envía a nadie y no falla', async () => {
    const { enviar } = correo(() => true);

    expect((await enviar(veintitres)).size).toBe(0);
  });
});
