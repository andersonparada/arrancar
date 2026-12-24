import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../pruebas/dobles-compartidos.js';
import { exigirOperadorVigente, exigirQuePuedaAdministrar, type EstadoDelAlta } from './alta-de-la-cuenta.js';
import { DebeCambiarLaContrasena, SoporteSoloRecuperaAlPropietario } from './errores.js';

const alta = (terminada: boolean, pendiente = false): EstadoDelAlta => ({
  estaTerminada: async () => terminada,
  tieneContrasenaPendiente: async () => pendiente,
});

describe('quién puede escribir usuarios, roles y permisos', () => {
  const empresa = operadorDePrueba();
  const soporte = operadorDePrueba({ esSuperacceso: true });

  it('soporte, solo durante el alta; la empresa, siempre', async () => {
    await expect(exigirQuePuedaAdministrar(alta(false), soporte)).resolves.toBeUndefined();
    await expect(exigirQuePuedaAdministrar(alta(true), soporte)).rejects.toThrow(SoporteSoloRecuperaAlPropietario);
    await expect(exigirQuePuedaAdministrar(alta(true), empresa)).resolves.toBeUndefined();
  });

  it('nadie cuya contraseña dejó de servir mientras esperaba', async () => {
    await expect(exigirOperadorVigente(alta(true, true), empresa)).rejects.toThrow(DebeCambiarLaContrasena);
    await expect(exigirQuePuedaAdministrar(alta(false, true), empresa)).rejects.toThrow(DebeCambiarLaContrasena);
  });
});
