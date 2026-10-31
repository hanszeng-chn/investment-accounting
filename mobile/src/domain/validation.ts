import { z } from 'zod';

import { isValidCreateAmount, isValidRecordAmount } from './money';

export const assetTypeSchema = z.enum(['SPARE', 'STEADY', 'LONGTERM']);
export const perspectiveSchema = z.enum(['INVESTOR', 'MANAGER']);

export const assetFormSchema = z.object({
  name: z.string().trim().min(1, '请输入资产名称').max(30, '名称最多 30 个字'),
  amount: z
    .string()
    .refine(isValidCreateAmount, '请输入大于 0 且不超过 10 亿的金额'),
  type: assetTypeSchema,
  perspective: perspectiveSchema,
  note: z.string().trim().max(200, '备注最多 200 个字').optional(),
});

export type AssetFormValues = z.infer<typeof assetFormSchema>;

export const recordFormSchema = z.object({
  type: z.enum(['TOTAL_ASSETS', 'TRANSFER']),
  amount: z.string().refine(isValidRecordAmount, '请输入有效金额（绝对值不超过 10 亿）'),
  businessDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '请选择有效日期'),
  note: z.string().trim().max(200, '备注最多 200 个字').optional(),
});

export type RecordFormValues = z.infer<typeof recordFormSchema>;
