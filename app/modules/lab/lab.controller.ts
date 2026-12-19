import { Body, Controller, Get, Post, Query, Res } from '@nestjs/common';
import { BaseController } from '@fsiaonma/elpis/nest';
import type { Response } from 'express';
import { LabRepository } from './lab.repository';
import { LabEvalService } from './lab.eval';
import { LabOrchestratorService } from './lab.orchestrator';
import type { ExperimentSpec } from '../../contracts/lab.types';
import { ensureFormulaLabScene } from './lab.scene';
import { LabGenerativeService } from './lab.generative';
import { SCENE_FRAME_HTML } from './lab.runtime';

@Controller('api/lab')
export class LabController extends BaseController {
  constructor(
    private readonly repo: LabRepository,
    private readonly evalService: LabEvalService,
    private readonly orchestrator: LabOrchestratorService,
    private readonly generative: LabGenerativeService,
  ) {
    super();
  }

  @Get('config')
  getConfig() {
    return this.success({
      name: 'Playlab · 万物互联实验室',
      llmEnabled: this.orchestrator.hasLlmConfigured(),
      model: this.generative.modelName(),
      sceneFrameHtml: SCENE_FRAME_HTML,
      dashboardUrl: '/view/dashboard/schema?proj_key=studio&key=experiments',
    });
  }

  @Get('list')
  list(@Query('subject') subject?: string, @Query('keyword') keyword?: string) {
    const items = this.repo.list({ subject, keyword }).map((item) => {
      if (!item.evalReport) {
        return this.evalService.verifyAndRepair(item).spec;
      }
      return item;
    });
    return this.success(items);
  }

  @Get('detail')
  detail(@Query('id') id: string) {
    if (!id) return this.fail('missing experiment id', 400);
    const found = this.repo.findById(id);
    if (!found) return this.fail('experiment not found', 404);
    this.repo.incrementPlay(id);
    let spec = found;
    if (!spec.evalReport) {
      spec = this.evalService.verifyAndRepair(spec).spec;
    }
    const withScene = ensureFormulaLabScene(spec);
    if (withScene !== spec || !found.evalReport || !found.scene) {
      this.repo.save(withScene);
    }
    return this.success(withScene);
  }

  @Post('like')
  like(@Body() body: { id?: string }) {
    if (!body?.id) return this.fail('missing experiment id', 400);
    const updated = this.repo.incrementLike(body.id);
    if (!updated) return this.fail('experiment not found', 404);
    return this.success({ id: updated.id, likes: updated.meta.likes });
  }

  @Post('verify')
  verify(@Body() body: { spec?: ExperimentSpec }) {
    if (!body?.spec) return this.fail('missing spec', 400);
    const result = this.evalService.verifyAndRepair(body.spec);
    return this.success(result);
  }

  /** 生成式画面在浏览器里运行报错时，带着错误让模型修复 */
  @Post('repair')
  async repair(@Body() body: { id?: string; error?: string }) {
    if (!body?.id) return this.fail('missing experiment id', 400);
    const found = this.repo.findById(body.id);
    if (!found) return this.fail('experiment not found', 404);
    try {
      const fixed = await this.generative.repairRuntimeError(found, body.error || '未知运行错误');
      return this.success(fixed);
    } catch (err) {
      return this.fail(err instanceof Error ? err.message : '修复失败', 500);
    }
  }

  @Post('generate/stream')
  async generateStream(
    @Body() body: { prompt?: string; instant?: boolean; mode?: 'auto' | 'offline' },
    @Res() res: Response,
  ) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof (res as unknown as { flushHeaders?: () => void }).flushHeaders === 'function') {
      (res as unknown as { flushHeaders: () => void }).flushHeaders();
    }

    const emit = (event: string, data: unknown) => {
      if (res.writableEnded) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      await this.orchestrator.generateStream(body?.prompt || '', emit, {
        instant: Boolean(body?.instant),
        mode: body?.mode || 'auto',
      });
    } catch (err) {
      emit('error', {
        code: 500,
        message: err instanceof Error ? err.message : '生成失败',
      });
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  }
}
