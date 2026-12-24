import { describe, expect, it } from 'vitest';
import { SoporteSoloRecuperaAlPropietario } from '../../compartido/aplicacion/errores.js';
import { operadorDePrueba, UnidadDeTrabajoEnMemoria } from '../../compartido/pruebas/dobles-compartidos.js';
import { UsuarioDeVariasCuentas } from '../dominio/errores.js';
import { ContrasenaAjena, ContrasenaDeDuenoSoloSoporte, FaltaElMotivoDelRestablecimiento } from './contrasena-ajena.js';

interface Situacion {
  terminada?: boolean;
  /** Las cuentas donde el usuario afectado es propietario; `'operador'` es la de la empresa activa. */
  propietarioEn?: string[];
  dueno?: boolean;
  accesoTotal?: boolean;
}

const soporte = operadorDePrueba({ esSuperacceso: true });
const empresa = operadorDePrueba();

function regla({ terminada = false, propietarioEn = [], dueno = false, accesoTotal = false }: Situacion) {
  return new ContrasenaAjena({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    duenos: { esDuenoVigente: async () => dueno },
    propietarios: {
      estaTerminada: async () => terminada,
      soportePuedeRecuperar: async (_usuario, cuentaId) => propietarioEn.includes(cuentaId),
      recuperablesPorSoporte: async () => [],
      tieneAccesoTotal: async () => accesoTotal,
      debeEstrenarAlguna: async () => false,
      tieneContrasenaPendiente: async () => false,
      bloquearParaElCambioPropio: async () => undefined,
      terminarLasDelPropietario: async () => [],
      anotarContrasenaDeLaEmpresa: async () => undefined,
    },
  });
}

const aOtro = { usuarioId: 'u', motivo: 'La olvidó.', otrasCuentas: 0, otras: [] };
const sinMotivo = { ...aOtro, motivo: undefined };
const otra = { cuentaId: 'otra', empresaId: 'e2', usuarioId: soporte.usuarioId };
const enDosCuentas = { ...aOtro, otrasCuentas: 1, otras: [otra] };

describe('poner la contraseña de otra persona', () => {
  it('después del alta, soporte solo recupera al propietario y siempre con motivo', async () => {
    const recuperar = regla({ terminada: true, propietarioEn: [soporte.cuentaId] });

    await expect(recuperar.revisar(soporte, aOtro)).resolves.toBe('recuperacion');
    await expect(recuperar.revisar(soporte, sinMotivo)).rejects.toThrow(FaltaElMotivoDelRestablecimiento);
    await expect(regla({ terminada: true }).revisar(soporte, aOtro)).rejects.toThrow(SoporteSoloRecuperaAlPropietario);
  });

  it('durante el alta soporte pone la de cualquiera, con motivo si es dueño', async () => {
    await expect(regla({}).revisar(soporte, sinMotivo)).resolves.toBe('ajena');
    await expect(regla({ dueno: true }).revisar(soporte, sinMotivo)).rejects.toThrow(FaltaElMotivoDelRestablecimiento);
  });

  it('a quien trabaja en varias cuentas soporte solo lo recupera si es propietario en todas', async () => {
    const enLasDos = regla({ propietarioEn: [soporte.cuentaId, 'otra'] });

    await expect(enLasDos.revisar(soporte, enDosCuentas)).resolves.toBe('recuperacion');
    for (const propietarioEn of [[soporte.cuentaId], ['otra']]) {
      await expect(regla({ propietarioEn }).revisar(soporte, enDosCuentas)).rejects.toThrow(UsuarioDeVariasCuentas);
    }
    // Una cuenta que no se puede revisar no se da por buena, y se dice por qué.
    await expect(enLasDos.revisar(soporte, { ...enDosCuentas, otras: [] })).rejects.toThrow(/inactiva/);
  });

  it('a la empresa el alta no la limita, salvo la contraseña de un dueño', async () => {
    await expect(regla({ terminada: true }).revisar(empresa, aOtro)).resolves.toBe('ajena');
    await expect(regla({ dueno: true }).revisar(empresa, aOtro)).rejects.toThrow(ContrasenaDeDuenoSoloSoporte);
  });

  it('a un dueño que soporte no recupera lo restablece quien tiene acceso total, con motivo', async () => {
    const nombradoDespues = regla({ terminada: true, dueno: true, accesoTotal: true });

    await expect(nombradoDespues.revisar(empresa, aOtro)).resolves.toBe('de_dueno_por_la_empresa');
    await expect(nombradoDespues.revisar(empresa, sinMotivo)).rejects.toThrow(FaltaElMotivoDelRestablecimiento);
    await expect(regla({ terminada: true, dueno: true }).revisar(empresa, aOtro)).rejects.toThrow(
      ContrasenaDeDuenoSoloSoporte,
    );
  });

  it('a un dueño que soporte sí recupera no lo restablece la empresa', async () => {
    const propietarioYDueno = { terminada: true, dueno: true, accesoTotal: true, propietarioEn: [empresa.cuentaId] };

    await expect(regla(propietarioYDueno).revisar(empresa, aOtro)).rejects.toThrow(ContrasenaDeDuenoSoloSoporte);
  });
});
