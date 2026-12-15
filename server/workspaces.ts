import { randomBytes, createHash } from 'node:crypto';
import type { Collection, Db } from 'mongodb';
import type { Workspace } from '../shared/model.ts';
import { sampleWorkspace } from './sample.ts';

export const lifetime = 7 * 86400;
export const token = () => randomBytes(32).toString('hex');
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
interface RecordData extends Workspace {
  _id: string;
  expiresAt: Date;
}

export class Problem extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export class WorkspaceStore {
  private records: Collection<RecordData>;
  constructor(db: Db) {
    this.records = db.collection<RecordData>('workspaces');
  }
  async prepare() {
    await this.records.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    await this.records.createIndex(
      { shareKey: 1 },
      { unique: true, partialFilterExpression: { shareKey: { $type: 'string' } } },
    );
  }
  async create() {
    const secret = token();
    const data = sampleWorkspace(Date.now());
    await this.records.insertOne({
      ...data,
      _id: hash(secret),
      expiresAt: new Date(Date.now() + lifetime * 1000),
    });
    return { secret, data };
  }
  async read(secret?: string) {
    if (!secret || !/^[a-f0-9]{64}$/.test(secret)) return null;
    const row = await this.records.findOne({ _id: hash(secret), expiresAt: { $gt: new Date() } });
    if (!row) return null;
    const { services, incidents, revision, shareKey } = row;
    return { services, incidents, revision, shareKey };
  }
  async published(key: string) {
    if (!/^[a-f0-9]{64}$/.test(key)) return null;
    return this.records.findOne({ shareKey: key, expiresAt: { $gt: new Date() } });
  }
  // A compare-and-swap protects even unrelated concurrent changes to the snapshot.
  // Retry against fresh data. The caller's incident version check still applies.
  async change(secret: string | undefined, edit: (data: Workspace) => void) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const data = await this.read(secret);
      if (!data || !secret)
        throw new Problem(401, 'Session expired. Reload to open a new workspace.');
      edit(data);
      const revision = data.revision++;
      const result = await this.records.updateOne(
        { _id: hash(secret), revision, expiresAt: { $gt: new Date() } },
        { $set: data },
      );
      if (result.matchedCount) return data;
    }
    throw new Problem(409, 'The workspace changed. Refresh and try again.');
  }
}
