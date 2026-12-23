import type { usarEntornoApi } from './entorno-api.js';

interface ModuloDeCuenta {
  entorno: ReturnType<typeof usarEntornoApi>;
  cuentaId: string;
  modulo: string;
}

/** Corre la revisión con el módulo apagado para la cuenta y lo vuelve a activar, también si falla. */
export async function sinModulo(
  { entorno, cuentaId, modulo }: ModuloDeCuenta,
  revisar: () => Promise<void>,
): Promise<void> {
  const url = `/api/plataforma/cuentas/${cuentaId}/modulos/${modulo}`;
  await entorno.soporte.delete(url);
  try {
    await revisar();
  } finally {
    await entorno.soporte.put(url);
  }
}
