import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../compartido/aplicacion/operador.js';
import { UnidadDeTrabajoEnMemoria } from '../../../compartido/pruebas/dobles-compartidos.js';
import { ContrasenaActualIncorrecta } from '../../dominio/errores.js';
import { CambiarContrasena } from './cambiar-contrasena.js';

const usuarioId = '5f0d3a52-33a7-4d19-8c51-0b4a3a9b0c11';
const operador = { usuarioId, cuentaId: 'cuenta-a', empresaId: 'empresa-a', esSuperacceso: false } as Operador;

function casoDeUso(): CambiarContrasena {
  const usuario = { id: { valor: usuarioId }, esSuperacceso: false, instantanea: () => ({ hashContrasena: 'hash' }) };
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: {
      buscarParaModificar: async () => usuario,
      pertenenciaEn: async () => ({ enLaCuenta: true, otrasCuentas: 0 }),
    },
    cifrador: { cifrar: async () => 'hash-nuevo', coincide: async () => false },
    empresas: { disponiblesPara: async () => [] },
    propietarios: { bloquearParaElCambioPropio: async () => {} },
  };
  return new CambiarContrasena(dependencias as unknown as ConstructorParameters<typeof CambiarContrasena>[0]);
}

describe('CambiarContrasena', () => {
  it('con el id propio en mayúsculas sigue exigiendo la contraseña actual', async () => {
    const cambio = casoDeUso().ejecutar(operador, {
      usuarioId: usuarioId.toUpperCase(),
      contrasena: 'contrasena-nueva-segura',
    });

    await expect(cambio).rejects.toThrow(ContrasenaActualIncorrecta);
  });
});
