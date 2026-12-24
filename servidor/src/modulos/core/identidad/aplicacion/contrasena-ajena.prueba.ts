import { describe, expect, it } from 'vitest';
import { SoporteSoloRecuperaAlPropietario } from '../../compartido/aplicacion/errores.js';
import { operadorDePrueba } from '../../compartido/pruebas/dobles-compartidos.js';
import { ContrasenaAjena, ContrasenaDeDuenoSoloSoporte, FaltaElMotivoDelRestablecimiento } from './contrasena-ajena.js';

interface Situacion {
  terminada?: boolean;
  propietario?: boolean;
  dueno?: boolean;
}

function regla({ terminada = false, propietario = false, dueno = false }: Situacion): ContrasenaAjena {
  return new ContrasenaAjena({
    duenos: { esDuenoVigente: async () => dueno },
    propietarios: {
      estaTerminada: async () => terminada,
      esPropietario: async () => propietario,
      terminarLasDelPropietario: async () => false,
    },
  });
}

const soporte = operadorDePrueba({ esSuperacceso: true });
const empresa = operadorDePrueba();
const aOtro = { usuarioId: 'u', motivo: 'La olvidó.' };

describe('poner la contraseña de otra persona', () => {
  it('después del alta, soporte solo recupera al propietario y siempre con motivo', async () => {
    const recuperar = regla({ terminada: true, propietario: true });

    await expect(recuperar.revisar(soporte, aOtro)).resolves.toBe(true);
    await expect(recuperar.revisar(soporte, { usuarioId: 'u' })).rejects.toThrow(FaltaElMotivoDelRestablecimiento);
    await expect(regla({ terminada: true }).revisar(soporte, aOtro)).rejects.toThrow(SoporteSoloRecuperaAlPropietario);
  });

  it('durante el alta soporte pone la de cualquiera, con motivo si es dueño', async () => {
    await expect(regla({}).revisar(soporte, { usuarioId: 'u' })).resolves.toBe(false);
    await expect(regla({ dueno: true }).revisar(soporte, { usuarioId: 'u' })).rejects.toThrow(
      FaltaElMotivoDelRestablecimiento,
    );
  });

  it('a la empresa el alta no la limita, salvo la contraseña de un dueño', async () => {
    await expect(regla({ terminada: true }).revisar(empresa, aOtro)).resolves.toBe(false);
    await expect(regla({ dueno: true }).revisar(empresa, aOtro)).rejects.toThrow(ContrasenaDeDuenoSoloSoporte);
  });
});
