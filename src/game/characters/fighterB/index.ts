import type { ActionDef } from '../../core/types';
import { fighterAActions } from '../fighterA/actions';

/** 首版 fighterB 复用 fighterA 的动作数据 */
export const fighterBActions: ActionDef[] = fighterAActions;
