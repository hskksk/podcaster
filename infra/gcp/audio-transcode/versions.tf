terraform {
  # Pinned to the HCP Terraform workspace setting and
  # .github/workflows/terraform-audio-transcode.yml. VCS-driven runs use the
  # TFC workspace settings; CLI connections use TF_CLOUD_ORGANIZATION /
  # TF_CLOUD_PROJECT / TF_WORKSPACE. See TFC.md.
  required_version = "~> 1.17.1"

  cloud {}

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = ">= 5.40.0"
    }
  }
}
