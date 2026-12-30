import {
  careerPreferenceSchema,
  educationSchema,
  experienceSchema,
  skillCatalogQuerySchema,
  updateUserSkillSchema,
  userProfileSchema,
  userSkillSchema,
} from '@careerpilot/shared';
import { Router, type Request, type Response } from 'express';
import { createRequireAuth } from '../../middleware/auth.middleware.js';
import type { TokenService } from '../auth/token.service.js';
import type { ProfileService } from './profile.service.js';

export interface ProfileRouterOptions {
  readonly profileService: ProfileService;
  readonly tokenService: TokenService;
}

export function createProfileRouter(options: ProfileRouterOptions): Router {
  const router = Router();
  const requireAuth = createRequireAuth(options.tokenService);

  router.use(requireAuth);

  // ─── UserProfile ──────────────────────────────────────────────────────────
  router.get('/', async (req: Request, res: Response, next) => {
    try {
      const profile = await options.profileService.getProfile(req.userId!);
      res.status(200).json({ data: profile });
    } catch (error) {
      next(error);
    }
  });

  router.put('/', async (req: Request, res: Response, next) => {
    try {
      const dto = userProfileSchema.parse(req.body);
      const updated = await options.profileService.updateProfile(
        req.userId!,
        dto,
      );
      res.status(200).json({ data: updated });
    } catch (error) {
      next(error);
    }
  });

  // ─── Experiences ──────────────────────────────────────────────────────────
  router.get('/experiences', async (req: Request, res: Response, next) => {
    try {
      const experiences = await options.profileService.listExperiences(
        req.userId!,
      );
      res.status(200).json({ data: experiences });
    } catch (error) {
      next(error);
    }
  });

  router.post('/experiences', async (req: Request, res: Response, next) => {
    try {
      const dto = experienceSchema.parse(req.body);
      const created = await options.profileService.createExperience(
        req.userId!,
        dto,
      );
      res.status(201).json({ data: created });
    } catch (error) {
      next(error);
    }
  });

  router.put('/experiences/:id', async (req: Request, res: Response, next) => {
    try {
      const dto = experienceSchema.parse(req.body);
      const updated = await options.profileService.updateExperience(
        req.userId!,
        String(req.params.id),
        dto,
      );
      res.status(200).json({ data: updated });
    } catch (error) {
      next(error);
    }
  });

  router.delete(
    '/experiences/:id',
    async (req: Request, res: Response, next) => {
      try {
        const result = await options.profileService.deleteExperience(
          req.userId!,
          String(req.params.id),
        );
        res.status(200).json({ data: result });
      } catch (error) {
        next(error);
      }
    },
  );

  // ─── Educations ───────────────────────────────────────────────────────────
  router.get('/educations', async (req: Request, res: Response, next) => {
    try {
      const educations = await options.profileService.listEducations(
        req.userId!,
      );
      res.status(200).json({ data: educations });
    } catch (error) {
      next(error);
    }
  });

  router.post('/educations', async (req: Request, res: Response, next) => {
    try {
      const dto = educationSchema.parse(req.body);
      const created = await options.profileService.createEducation(
        req.userId!,
        dto,
      );
      res.status(201).json({ data: created });
    } catch (error) {
      next(error);
    }
  });

  router.put('/educations/:id', async (req: Request, res: Response, next) => {
    try {
      const dto = educationSchema.parse(req.body);
      const updated = await options.profileService.updateEducation(
        req.userId!,
        String(req.params.id),
        dto,
      );
      res.status(200).json({ data: updated });
    } catch (error) {
      next(error);
    }
  });

  router.delete(
    '/educations/:id',
    async (req: Request, res: Response, next) => {
      try {
        const result = await options.profileService.deleteEducation(
          req.userId!,
          String(req.params.id),
        );
        res.status(200).json({ data: result });
      } catch (error) {
        next(error);
      }
    },
  );

  // ─── Skills & Normalized Skill Catalog ────────────────────────────────────
  router.get('/skills/catalog', async (req: Request, res: Response, next) => {
    try {
      const query = skillCatalogQuerySchema.parse(req.query);
      const catalog = await options.profileService.searchSkillCatalog(query);
      res.status(200).json({ data: catalog });
    } catch (error) {
      next(error);
    }
  });

  router.get('/skills', async (req: Request, res: Response, next) => {
    try {
      const skills = await options.profileService.listSkills(req.userId!);
      res.status(200).json({ data: skills });
    } catch (error) {
      next(error);
    }
  });

  router.post('/skills', async (req: Request, res: Response, next) => {
    try {
      const dto = userSkillSchema.parse(req.body);
      const created = await options.profileService.addSkill(req.userId!, dto);
      res.status(201).json({ data: created });
    } catch (error) {
      next(error);
    }
  });

  router.put('/skills/:id', async (req: Request, res: Response, next) => {
    try {
      const dto = updateUserSkillSchema.parse(req.body);
      const updated = await options.profileService.updateSkill(
        req.userId!,
        String(req.params.id),
        dto,
      );
      res.status(200).json({ data: updated });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/skills/:id', async (req: Request, res: Response, next) => {
    try {
      const result = await options.profileService.deleteSkill(
        req.userId!,
        String(req.params.id),
      );
      res.status(200).json({ data: result });
    } catch (error) {
      next(error);
    }
  });

  // ─── Career Preferences ───────────────────────────────────────────────────
  router.get('/preferences', async (req: Request, res: Response, next) => {
    try {
      const preferences = await options.profileService.getPreferences(
        req.userId!,
      );
      res.status(200).json({ data: preferences });
    } catch (error) {
      next(error);
    }
  });

  router.put('/preferences', async (req: Request, res: Response, next) => {
    try {
      const dto = careerPreferenceSchema.parse(req.body);
      const updated = await options.profileService.updatePreferences(
        req.userId!,
        dto,
      );
      res.status(200).json({ data: updated });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
