export interface ReleaseFile {
  id: string;
  file_name: string;
  is_main_file: boolean;
  tags?: string[];
  size?: string;
  description?: string;
  signed_url?: string;
  version?: number;
}

export interface ReleaseVersion {
  id?: string;
  release_name: string;
  version_name: string;
  version_date?: string;
  description?: string;
  citation?: string;
  funding?: string;
  terms?: string;
  files?: ReleaseFile[];
}

export interface GetReleaseVersionsParams {
  include_files?: boolean;
  tag?: string;
  start_date?: string;
  end_date?: string;
  release_name?: string;
}

export interface GetReleaseVersionParams {
  include_files?: boolean;
}
