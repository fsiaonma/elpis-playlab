import { Body, Controller, Delete, Get, Post, Put, Query } from '@nestjs/common';
import { BaseController } from '@fsiaonma/elpis/nest';
import * as crypto from 'crypto';
import { LabRepository } from './lab.repository';
import { LabEvalService } from './lab.eval';
import { SEED_EXPERIMENTS } from './lab.seeds';
import type { ExperimentSpec, SubjectType } from '../../contracts/lab.types';

function toRow(spec: ExperimentSpec) {
  return {
    id: spec.id,
    title: spec.title,
    subject: spec.subject,
    grade: spec.grade,
    template: spec.template,
    evalScore: spec.evalReport?.score ?? 100,
    likes: spec.meta?.likes ?? 0,
    featured: spec.meta?.featured ? 'yes' : 'no',
    prompt: spec.prompt,
    createdAt: (spec.meta?.createdAt || '').replace('T', ' ').slice(0, 19),
  };
}

/**
 * CRUD controller matching Elpis schema-view contract (GET /list, GET, POST, PUT, DELETE).
 */
@Controller('api/lab/manage')
export class LabManageController extends BaseController {
  constructor(
    private readonly repo: LabRepository,
    private readonly evalService: LabEvalService,
  ) {
    super();
  }

  @Get('list')
  list(
    @Query('title') title?: string,
    @Query('subject') subject?: string,
    @Query('page') page = '1',
    @Query('size') size = '10',
  ) {
    const all = this.repo.list({ subject, keyword: title });
    const p = Math.max(1, Number(page) || 1);
    const s = Math.max(1, Math.min(50, Number(size) || 10));
    const slice = all.slice((p - 1) * s, p * s).map(toRow);
    return this.success(slice, { total: all.length });
  }

  @Get()
  getOne(@Query('id') id: string) {
    const found = this.repo.findById(id);
    if (!found) return this.fail('not found', 404);
    return this.success(toRow(found));
  }

  @Post()
  create(
    @Body()
    body: {
      title?: string;
      subject?: SubjectType;
      grade?: string;
      prompt?: string;
    },
  ) {
    const base: ExperimentSpec = JSON.parse(JSON.stringify(SEED_EXPERIMENTS[0]));
    base.id = `exp-${crypto.randomBytes(4).toString('hex')}`;
    base.title = (body?.title || '新建互动实验').trim();
    base.subject = body?.subject || 'science';
    base.grade = (body?.grade || '通用').trim();
    base.prompt = (body?.prompt || base.title).trim();
    base.meta = {
      author: '管理员',
      source: 'manual',
      featured: false,
      likes: 0,
      plays: 0,
      createdAt: new Date().toISOString(),
    };
    const { spec } = this.evalService.verifyAndRepair(base);
    this.repo.save(spec);
    return this.success(toRow(spec));
  }

  @Put()
  update(
    @Body()
    body: {
      id?: string;
      title?: string;
      subject?: SubjectType;
      grade?: string;
      featured?: string;
      prompt?: string;
    },
  ) {
    if (!body?.id) return this.fail('missing id', 400);
    const found = this.repo.findById(body.id);
    if (!found) return this.fail('not found', 404);
    if (body.title !== undefined) found.title = String(body.title).trim() || found.title;
    if (body.subject !== undefined) found.subject = body.subject;
    if (body.grade !== undefined) found.grade = String(body.grade).trim();
    if (body.prompt !== undefined) found.prompt = String(body.prompt).trim();
    if (body.featured !== undefined) found.meta.featured = body.featured === 'yes';
    this.repo.save(found);
    return this.success(toRow(found));
  }

  @Delete()
  remove(@Query('id') id?: string, @Body() body?: { id?: string }) {
    const targetId = id || body?.id;
    if (!targetId) return this.fail('missing id', 400);
    const ok = this.repo.remove(targetId);
    if (!ok) return this.fail('not found', 404);
    return this.success({ id: targetId });
  }
}
