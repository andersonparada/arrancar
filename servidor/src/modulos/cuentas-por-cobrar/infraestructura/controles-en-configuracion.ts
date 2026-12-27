import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { aCentavos, deCentavos } from '../../core/compartido/dominio/centavos.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { ConfiguracionDeControles } from '../aplicacion/puertos/puertos-de-controles.js';
import { CLAVES_DE_CONTROLES, type ControlesDeVentas } from '../dominio/controles-de-ventas.js';
import { unoPorUno } from '../../core/compartido/aplicacion/concurrencia.js';

type NombreDeControl = keyof typeof CLAVES_DE_CONTROLES;

/** Los montos se guardan como número en la configuración y viajan como texto con dos decimales. */
const MONTOS: readonly NombreDeControl[] = [
  'topeDeGasto',
  'topeDeCobroDirecto',
  'toleranciaDeCierre',
  'montoDeDevolucionSinAutorizacion',
];
const esMonto = (nombre: NombreDeControl) => MONTOS.includes(nombre);

const aGuardado = (nombre: NombreDeControl, valor: unknown) =>
  esMonto(nombre) ? aCentavos(String(valor)) / 100 : valor;
const aLeido = (nombre: NombreDeControl, valor: unknown) =>
  esMonto(nombre) ? deCentavos(Math.round(Number(valor) * 100)) : valor;

const controlesDeLaConfiguracion = () => Object.entries(CLAVES_DE_CONTROLES) as [NombreDeControl, string][];

/** Los controles de la empresa según su configuración de nivel empresa o, si no cambió nada, la de la instalación. */
export class ControlesEnConfiguracion implements ConfiguracionDeControles {
  async de({ cuentaId, empresaId }: Pick<Operador, 'cuentaId' | 'empresaId'>): Promise<ControlesDeVentas> {
    const entradas = await unoPorUno(controlesDeLaConfiguracion(), async ([nombre, clave]) => {
      const valor = await configuracion.lector.obtener(clave, { cuentaId, empresaId });
      return [nombre, aLeido(nombre, valor)] as const;
    });
    return Object.fromEntries(entradas) as unknown as ControlesDeVentas;
  }

  /** Solo escribe lo que cambia: así el motivo se pide cuando de verdad se mueve un control auditado. */
  async guardar(operador: Operador, controles: ControlesDeVentas, motivo?: string): Promise<void> {
    const destino = { cuentaId: operador.cuentaId, empresaId: operador.empresaId };
    const antes = await this.de(operador);
    for (const [nombre, clave] of controlesDeLaConfiguracion()) {
      if (antes[nombre] === controles[nombre]) continue;
      await configuracion.establecer.ejecutar({
        destino,
        nivel: 'empresa',
        clave,
        valor: aGuardado(nombre, controles[nombre]),
        usuarioId: operador.usuarioId,
        motivo,
      });
    }
  }
}
