import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { cupoRestante } from '../../../dominio/menu-del-dia.js';
import type { MenuDelMostradorDto, MenuDto } from '../../dto/menu.dto.js';
import type { ConsultasDeMenus } from '../../puertos/puertos-de-menus.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  consultas: ConsultasDeMenus;
  reloj: Reloj;
}

export class ObtenerMenuDelMostrador extends CasoDeUsoConFuncion<void, MenuDelMostradorDto[]> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /** Los menús activos de hoy con el precio que se cobrará y lo que queda del cupo (agotarlo avisa, no bloquea). */
  protected async correr(operador: Operador): Promise<MenuDelMostradorDto[]> {
    const { consultas, reloj } = this.dependencias;
    const activos = (await consultas.listar(await reloj.hoy(operador))).filter((menu) => menu.activo);
    const menus: MenuDelMostradorDto[] = [];
    for (const menu of activos) menus.push(await this.conLoQueQueda(menu));
    return menus;
  }

  private async conLoQueQueda({ id, nombre, renglones }: MenuDto): Promise<MenuDelMostradorDto> {
    const vendido = await this.dependencias.consultas.vendido(id);
    return {
      id,
      nombre,
      renglones: renglones.map(({ productoId, precio, precioDelDia, cupo }) => ({
        productoId,
        precio: precioDelDia ?? precio,
        cupo,
        queda: cupoRestante(cupo, vendido.get(productoId) ?? 0),
      })),
    };
  }
}
